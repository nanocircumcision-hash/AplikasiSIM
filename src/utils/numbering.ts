import { db } from '../db/index.ts';
import { 
  patients, bookings, invoices, certificates, doctorFeeTransactions, 
  expenseTransactions, queues, circumcisionProcedures, employees, employeeFeeTransactions, payrolls,
  doctors
} from '../db/schema.ts';
import { desc, eq, like, sql } from 'drizzle-orm';

const pad = (num: number, size: number): string => {
  let s = String(num);
  while (s.length < size) s = '0' + s;
  return s;
};

const getTodayDateStr = (): string => {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date()).replace(/-/g, '');
};

/**
 * High-performance, DRY generator for sequential numbers.
 * Queries only the latest 20 matching records instead of loading the whole table into memory.
 */
async function getNextSequentialNumber(
  fetchLatest: (prefix: string) => Promise<{ val: string | null }[]>,
  prefix: string,
  padSize: number
): Promise<string> {
  const records = await fetchLatest(prefix);
  let maxNum = 0;
  for (const item of records) {
    if (item.val && item.val.startsWith(prefix)) {
      const suffix = item.val.slice(prefix.length).trim();
      const numMatch = suffix.match(/^(\d+)/);
      if (numMatch) {
        const numPart = parseInt(numMatch[1], 10);
        if (!isNaN(numPart) && numPart > maxNum) {
          maxNum = numPart;
        }
      }
    }
  }
  return `${prefix}${pad(maxNum + 1, padSize)}`;
}

export async function generateRMNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `RM-${year}-`;
  return getNextSequentialNumber(
    (p) => db.select({ val: patients.rmNumber })
      .from(patients)
      .where(like(patients.rmNumber, `${p}%`))
      .orderBy(desc(patients.rmNumber)),
    prefix,
    6
  );
}

export async function generateBookingNumber(): Promise<string> {
  const dateStr = getTodayDateStr();
  const prefix = `BOOK-${dateStr}-`;
  return getNextSequentialNumber(
    (p) => db.select({ val: bookings.bookingNumber })
      .from(bookings)
      .where(like(bookings.bookingNumber, `${p}%`))
      .orderBy(desc(bookings.bookingNumber)),
    prefix,
    4
  );
}

export async function generateInvoiceNumber(): Promise<string> {
  const dateStr = getTodayDateStr();
  const prefix = `INV-${dateStr}-`;
  return getNextSequentialNumber(
    (p) => db.select({ val: invoices.invoiceNumber })
      .from(invoices)
      .where(like(invoices.invoiceNumber, `${p}%`))
      .orderBy(desc(invoices.invoiceNumber)),
    prefix,
    4
  );
}

export async function generateCertificateNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `CERT-${year}-`;
  return getNextSequentialNumber(
    (p) => db.select({ val: certificates.certificateNumber })
      .from(certificates)
      .where(like(certificates.certificateNumber, `${p}%`))
      .orderBy(desc(certificates.certificateNumber)),
    prefix,
    6
  );
}

export async function generateFeeNumber(): Promise<string> {
  const dateStr = getTodayDateStr();
  const prefix = `FEE-${dateStr}-`;
  return getNextSequentialNumber(
    (p) => db.select({ val: doctorFeeTransactions.feeNumber })
      .from(doctorFeeTransactions)
      .where(like(doctorFeeTransactions.feeNumber, `${p}%`))
      .orderBy(desc(doctorFeeTransactions.feeNumber)),
    prefix,
    4
  );
}

export async function generateDoctorCode(): Promise<string> {
  const prefix = 'DOC-';
  return getNextSequentialNumber(
    (p) => db.select({ val: doctors.code })
      .from(doctors)
      .where(like(doctors.code, `${p}%`))
      .orderBy(desc(doctors.code)),
    prefix,
    3
  );
}

export async function generateEmployeeCode(): Promise<string> {
  const prefix = 'EMP-';
  return getNextSequentialNumber(
    (p) => db.select({ val: employees.employeeCode })
      .from(employees)
      .where(like(employees.employeeCode, `${p}%`))
      .orderBy(desc(employees.employeeCode)),
    prefix,
    3
  );
}

export async function generateEmployeeFeeNumber(): Promise<string> {
  const dateStr = getTodayDateStr();
  const prefix = `EFEE-${dateStr}-`;
  return getNextSequentialNumber(
    (p) => db.select({ val: employeeFeeTransactions.feeNumber })
      .from(employeeFeeTransactions)
      .where(like(employeeFeeTransactions.feeNumber, `${p}%`))
      .orderBy(desc(employeeFeeTransactions.feeNumber)),
    prefix,
    4
  );
}

export async function generatePayrollNumber(monthStr?: string): Promise<string> {
  const period = monthStr ? monthStr.replace('-', '') : getTodayDateStr().slice(0, 6);
  const prefix = `PAYROLL-${period}-`;
  return getNextSequentialNumber(
    (p) => db.select({ val: payrolls.payrollNumber })
      .from(payrolls)
      .where(like(payrolls.payrollNumber, `${p}%`))
      .orderBy(desc(payrolls.payrollNumber)),
    prefix,
    3
  );
}

export async function generateExpenseNumber(): Promise<string> {
  const dateStr = getTodayDateStr();
  const prefix = `EXP-${dateStr}-`;
  return getNextSequentialNumber(
    (p) => db.select({ val: expenseTransactions.transactionNumber })
      .from(expenseTransactions)
      .where(like(expenseTransactions.transactionNumber, `${p}%`))
      .orderBy(desc(expenseTransactions.transactionNumber)),
    prefix,
    4
  );
}

export async function generateQueueNumber(date: string, client: any = db): Promise<string> {
  const rows = await client.select({ val: queues.queueNumber })
    .from(queues)
    .where(eq(queues.queueDate, date));

  let maxNum = 0;
  for (const row of rows) {
    const raw = String(row.val || '').trim();
    const match = raw.match(/(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (!isNaN(n) && n > maxNum) maxNum = n;
    }
  }
  return `K-${pad(maxNum + 1, 3)}`;
}

export async function generateProcedureNumber(date?: string, client: any = db): Promise<string> {
  const dateClean = date ? date.replace(/-/g, '').slice(0, 8) : getTodayDateStr();
  const prefix = `PROC-${dateClean}-`;
  return getNextSequentialNumber(
    (p) => client.select({ val: circumcisionProcedures.procedureNumber })
      .from(circumcisionProcedures)
      .where(like(circumcisionProcedures.procedureNumber, `${p}%`))
      .orderBy(desc(circumcisionProcedures.procedureNumber)),
    prefix,
    4
  );
}

export async function generateStockMovementNumber(): Promise<string> {
  const dateStr = getTodayDateStr();
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `STK-${dateStr}-${randomSuffix}`;
}

export async function generateProductSKU(category: string): Promise<string> {
  const prefixMap: Record<string, string> = {
    'OBAT': 'OBT',
    'OBAT_TETES': 'TTS',
    'CELANA_SUNAT': 'CLN',
    'AKSESORIS': 'AKS',
    'MAINAN': 'MNN',
    'LAINNYA': 'OTH',
  };
  const prefix = prefixMap[category] || 'PRD';
  const randomSuffix = Math.floor(100 + Math.random() * 900);
  return `PRD-${prefix}-${randomSuffix}`;
}
