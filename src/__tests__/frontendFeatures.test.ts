import { createInitialSeedSnapshot } from '../modules/shared/seedData';
import { validateTrustedIdentityEmail } from '../utils/formatters';
import { filterSnapshotForExport, generateQashPdfReport } from '../utils/pdfExport';
import {
  evaluatePasswordStrength,
  hashPinWithSalt,
  validateNewPin,
  validateStrongPassword,
} from '../utils/pinSecurity';

describe('Validaciones frontend, fortaleza PBKDF2 y generación PDF por período', () => {
  test('validateTrustedIdentityEmail exige proveedores reales (@gmail.com, etc.) y rechaza ficticios', () => {
    expect(validateTrustedIdentityEmail('edwin.esquivel@gmail.com').valid).toBe(true);
    expect(validateTrustedIdentityEmail('Aprendiz@Soy.Sena.Edu.Co').normalized).toBe(
      'aprendiz@soy.sena.edu.co',
    );
    expect(validateTrustedIdentityEmail('alguien@outlook.com').valid).toBe(true);

    expect(validateTrustedIdentityEmail('prueba@correo.com').valid).toBe(false);
    expect(validateTrustedIdentityEmail('anonimo@yopmail.com').valid).toBe(false);
    expect(validateTrustedIdentityEmail('ab@gmail.com').valid).toBe(false);
    expect(validateTrustedIdentityEmail('sin-arroba').valid).toBe(false);
  });

  test('evaluatePasswordStrength y hashPinWithSalt separan fortaleza real y producen sal única PBKDF2', async () => {
    expect(evaluatePasswordStrength('abc').score).toBeLessThanOrEqual(1);
    expect(evaluatePasswordStrength('Abcdef12').checks.hasUniqueSymbol).toBe(false);
    expect(validateStrongPassword('Abcdef12').valid).toBe(false);

    const strong = evaluatePasswordStrength('Qash$Segura2026!');
    expect(strong.score).toBe(4);
    expect(strong.label).toBe('Muy fuerte');
    expect(validateStrongPassword('Qash$Segura2026!').valid).toBe(true);

    expect(validateNewPin('1234').valid).toBe(false);
    expect(validateNewPin('5839').valid).toBe(true);

    const h1 = await hashPinWithSalt('Qash$Segura2026!');
    const h2 = await hashPinWithSalt('Qash$Segura2026!');
    expect(h1).toMatch(/^pbkdf2_sha256\$10000\$/);
    expect(h2).toMatch(/^pbkdf2_sha256\$10000\$/);
    expect(h1).not.toBe(h2);
  });

  test('generateQashPdfReport filtra por período (hoy/semana/mes/todo) e incluye Qash, creadores y libre de uso', () => {
    const refDate = new Date(2026, 11, 15, 14, 0, 0, 0); // 15 dic 2026
    const snap = createInitialSeedSnapshot(refDate.toISOString());
    snap.transactions = [
      {
        id: 'tx-hoy',
        usuario_id: 'user-1',
        categoria_id: 'cat-food',
        monto: 12000,
        tipo: 'gasto',
        descripcion: 'Almuerzo hoy',
        fecha_registro: new Date(2026, 11, 15, 11, 30, 0, 0).toISOString(),
        origen: 'manual',
      },
      {
        id: 'tx-sem',
        usuario_id: 'user-1',
        categoria_id: 'cat-transport',
        monto: 8000,
        tipo: 'gasto',
        descripcion: 'Pasaje semana',
        fecha_registro: new Date(2026, 11, 12, 9, 0, 0, 0).toISOString(),
        origen: 'manual',
      },
      {
        id: 'tx-mes',
        usuario_id: 'user-1',
        categoria_id: 'cat-services',
        monto: 95000,
        tipo: 'gasto',
        descripcion: 'Internet diciembre',
        fecha_registro: new Date(2026, 11, 2, 10, 0, 0, 0).toISOString(),
        origen: 'manual',
      },
      {
        id: 'tx-viejo',
        usuario_id: 'user-1',
        categoria_id: 'cat-salary',
        monto: 1500000,
        tipo: 'ingreso',
        descripcion: 'Salario noviembre',
        fecha_registro: new Date(2026, 10, 15, 10, 0, 0, 0).toISOString(),
        origen: 'manual',
      },
    ];

    expect(filterSnapshotForExport(snap, 'hoy', refDate).transactions.map((t) => t.id)).toEqual([
      'tx-hoy',
    ]);
    expect(filterSnapshotForExport(snap, 'semana', refDate).transactions.map((t) => t.id)).toEqual([
      'tx-hoy',
      'tx-sem',
    ]);
    expect(filterSnapshotForExport(snap, 'mes', refDate).transactions.map((t) => t.id)).toEqual([
      'tx-hoy',
      'tx-sem',
      'tx-mes',
    ]);
    expect(filterSnapshotForExport(snap, 'todo', refDate).transactions).toHaveLength(4);

    const pdf = generateQashPdfReport(snap, 'semana', refDate);
    const pdfAscii = Array.from(pdf.bytes, (b) => String.fromCharCode(b)).join('');
    expect(pdfAscii.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfAscii).toContain('%%EOF');
    expect(pdf.summaryText).toContain('QASH');
    expect(pdf.summaryText).toContain('Edwin Esquivel');
    expect(pdf.summaryText).toContain('Jose Esneider Covaleda Hort');
    expect(pdf.summaryText).toContain('Libre de uso');
    expect(pdf.summaryText).toContain('Almuerzo hoy');
    expect(pdf.summaryText).not.toContain('Salario noviembre');
  });
});
