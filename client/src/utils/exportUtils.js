import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate } from './format';

const escapeCSV = (val) => {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const downloadCSV = (filename, headers, rows) => {
  const csvContent = [
    headers.map(escapeCSV).join(','),
    ...rows.map((row) => row.map(escapeCSV).join(',')),
  ].join('\r\n');

  // UTF-8 BOM so Microsoft Excel displays ₹ cleanly
  const blob = new Blob(['\uFEFF' + csvContent], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const exportTransactionsCSV = (transactions, dateFormat = 'DD-MM-YYYY', filename = 'mykhata-transactions.csv') => {
  const headers = [
    'Date',
    'Type',
    'Category / Source',
    'Amount (INR)',
    'Location',
    'Payment Method',
    'Description',
    'Notes',
  ];
  const rows = transactions.map((t) => [
    formatDate(t.date, dateFormat),
    t.type === 'income' ? 'Income' : 'Expense',
    t.category?.name || 'Uncategorized',
    t.amount,
    t.location,
    t.paymentMethod,
    t.description || '',
    t.notes || '',
  ]);
  downloadCSV(filename, headers, rows);
};

const fmtPdfAmount = (amt) =>
  `Rs. ${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(amt) || 0)}`;

export const exportReportPDF = ({ report, dateLabel, year }) => {
  const doc = new jsPDF();

  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text('MyKhata — Financial Report', 14, 18);

  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(`Period: ${dateLabel}   |   Report Year: ${year}   |   Currency: INR`, 14, 25);

  // Summary Table
  autoTable(doc, {
    startY: 31,
    head: [['Metric', 'Value']],
    body: [
      ['Total Income', fmtPdfAmount(report.summary.totalIncome)],
      ['Total Expenses', fmtPdfAmount(report.summary.totalExpenses)],
      ['Net Savings', fmtPdfAmount(report.summary.totalSavings)],
      ['Savings Rate', `${report.summary.savingsPercentage}%`],
      ['Total Transactions', String(report.summary.transactionCount)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [5, 150, 105] },
    styles: { fontSize: 9 },
  });

  // Location Summary
  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 8,
    head: [['Location', 'Income', 'Expenses', 'Savings', 'Expense Share']],
    body: report.locationReport.map((l) => [
      l.location,
      fmtPdfAmount(l.income),
      fmtPdfAmount(l.expenses),
      fmtPdfAmount(l.savings),
      `${l.expenseSharePercentage}%`,
    ]),
    theme: 'striped',
    headStyles: { fillColor: [30, 41, 59] },
    styles: { fontSize: 9 },
  });

  // Category Expenses
  if (report.categoryExpenseReport.length > 0) {
    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 8,
      head: [['Expense Category', 'Transactions', 'Amount', 'Share']],
      body: report.categoryExpenseReport.map((c) => [
        c.name,
        String(c.count),
        fmtPdfAmount(c.amount),
        `${c.percentage}%`,
      ]),
      theme: 'striped',
      headStyles: { fillColor: [225, 29, 72] },
      styles: { fontSize: 9 },
    });
  }

  // Monthly Yearly Breakdown
  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 8,
    head: [['Month (' + year + ')', 'Income', 'Expenses', 'Savings', 'Savings %']],
    body: report.monthlyReport.map((m) => [
      m.label,
      fmtPdfAmount(m.income),
      fmtPdfAmount(m.expenses),
      fmtPdfAmount(m.savings),
      `${m.savingsPercentage}%`,
    ]),
    theme: 'grid',
    headStyles: { fillColor: [5, 150, 105] },
    styles: { fontSize: 8.5 },
  });

  doc.save(`mykhata-financial-report-${year}.pdf`);
};

export const exportReportCSV = ({ report, year }) => {
  const headers = ['Section', 'Label', 'Income (INR)', 'Expenses (INR)', 'Savings / Net (INR)', 'Percentage / Share', 'Count'];
  const rows = [
    ['Summary', 'Period Totals', report.summary.totalIncome, report.summary.totalExpenses, report.summary.totalSavings, `${report.summary.savingsPercentage}%`, report.summary.transactionCount],
    ...report.locationReport.map((l) => [
      'Location',
      l.location,
      l.income,
      l.expenses,
      l.savings,
      `${l.expenseSharePercentage}%`,
      l.incomeCount + l.expenseCount,
    ]),
    ...report.categoryExpenseReport.map((c) => [
      'Expense Category',
      c.name,
      0,
      c.amount,
      -c.amount,
      `${c.percentage}%`,
      c.count,
    ]),
    ...report.paymentMethodReport.map((p) => [
      'Payment Method',
      p.paymentMethod,
      p.income,
      p.expenses,
      p.income - p.expenses,
      `${p.expensePercentage}%`,
      p.count,
    ]),
    ...report.monthlyReport.map((m) => [
      `Monthly (${year})`,
      m.label,
      m.income,
      m.expenses,
      m.savings,
      `${m.savingsPercentage}%`,
      m.transactionCount,
    ]),
  ];
  downloadCSV(`mykhata-report-${year}.csv`, headers, rows);
};
