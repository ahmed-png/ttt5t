import { strToU8, zipSync } from 'fflate'
import type { OrderRecord } from './db.js'

type CellValue = string | number | null
type InvoiceRow = { values: CellValue[]; style?: number }

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

function columnName(index: number): string {
  let value = index + 1
  let name = ''
  while (value > 0) {
    const remainder = (value - 1) % 26
    name = String.fromCharCode(65 + remainder) + name
    value = Math.floor((value - 1) / 26)
  }
  return name
}

function paymentMethodLabel(method: OrderRecord['payments'][number]['method']): string {
  const labels = {
    cash: 'نقدًا / Cash',
    bank_transfer: 'تحويل مصرفي / Bank transfer',
    card: 'بطاقة / Card',
    other: 'أخرى / Other',
  }
  return labels[method]
}

function invoiceSheet(order: OrderRecord): string {
  const rows: InvoiceRow[] = [
    { values: [`دجلة جملة | Dijla Wholesale — فاتورة الطلب ${order.orderNumber}`], style: 1 },
    { values: ['رقم الطلب / Order number', order.orderNumber, null, 'تاريخ الطلب / Order date', order.createdAt] },
    { values: ['التاجر / Trader', order.companyName, null, 'اسم المسؤول / Contact', order.traderName] },
    { values: ['البريد / Email', order.email, null, 'موقع العمل / Business location', order.businessLocation] },
    { values: ['الاستلام / Delivery', order.deliveryMethod === 'company_pickup' ? 'استلام من الشركة / Company pickup' : 'توصيل لمنشأة التاجر / Trader delivery'] },
    { values: ['عنوان التوصيل / Delivery address', order.deliveryMethod === 'trader_company' ? order.deliveryAddress : ''] },
    { values: ['شركة الشحن / Carrier', order.carrier, null, 'رقم التتبع / Tracking number', order.trackingNumber] },
    { values: [] },
    { values: ['المنتج / Product', 'الخيار / Variant', 'الكمية / Quantity', 'سعر القطعة / Unit price (IQD)', 'إجمالي البضاعة / Goods total (IQD)', 'تفاصيل التخليص / Customs details', 'تخليص القطعة / Customs per unit (IQD)', 'إجمالي التخليص / Customs total (IQD)', 'شحن القطعة / Shipping per unit (IQD)', 'إجمالي الشحن / Shipping total (IQD)'], style: 1 },
    ...order.items.map((item) => ({
      values: [
        item.productName,
        `${item.color} · ${item.size}`,
        item.quantity,
        item.unitPrice,
        item.lineTotal,
        item.customsDetails,
        item.customsFeePerUnit,
        item.customsTotal,
        item.shippingFeePerUnit,
        item.shippingFeePerUnit * item.quantity,
      ],
    })),
    { values: [] },
    { values: ['مجموع البضائع / Merchandise subtotal', null, null, null, order.subtotal], style: 2 },
    { values: ['مجموع التخليص / Customs total', null, null, null, order.customsAmount] },
    { values: ['شحن المنتجات / Product shipping', null, null, null, order.productShippingAmount] },
    { values: ['أجور التوصيل / Delivery fee', null, null, null, order.shippingCost] },
    { values: ['إجمالي الطلب / Order total', null, null, null, order.totalAmount], style: 2 },
    { values: [`الدفعة الأولى (${order.upfrontPercent}%) / Initial payment`, null, null, null, order.upfrontAmount] },
    { values: ['الدفعة الأولى المستلمة / Initial received', null, null, null, order.upfrontPaid ? order.upfrontAmount : 0] },
    { values: [`الرصيد المؤجل (${order.deferredPercent}٪) مع أجور التوصيل / Deferred balance plus delivery fee`, null, null, null, order.balanceAmount] },
    { values: ['الرصيد المستلم / Balance received', null, null, null, order.balancePaid ? order.balanceAmount : 0] },
    { values: ['مجموع المقبوض / Total received', null, null, null, order.amountReceived], style: 2 },
    { values: ['المتبقي / Outstanding balance', null, null, null, order.remainingAmount], style: 2 },
    { values: [] },
    { values: ['المرحلة / Stage', 'المبلغ / Amount (IQD)', 'الطريقة / Method', 'المرجع / Reference', 'وقت الاستلام / Received at'], style: 1 },
    ...order.payments.map((payment) => ({
      values: [
        payment.stage === 'upfront' ? 'الدفعة الأولى / Initial payment' : 'الرصيد / Balance',
        payment.amount,
        paymentMethodLabel(payment.method),
        payment.reference,
        payment.receivedAt,
      ],
    })),
  ]

  const sheetRows = rows.map(({ values, style }, rowIndex) => {
    const cells = values.map((value, columnIndex) => {
      if (value === null || value === undefined || value === '') return ''
      const reference = `${columnName(columnIndex)}${rowIndex + 1}`
      const styleAttribute = style ? ` s="${style}"` : ''
      if (typeof value === 'number' && Number.isFinite(value)) {
        return `<c r="${reference}"${styleAttribute}><v>${value}</v></c>`
      }
      return `<c r="${reference}" t="inlineStr"${styleAttribute}><is><t xml:space="preserve">${escapeXml(String(value))}</t></is></c>`
    }).join('')
    return `<row r="${rowIndex + 1}">${cells}</row>`
  }).join('')
  const lastRow = rows.length
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <dimension ref="A1:J${lastRow}"/>
  <sheetViews><sheetView workbookViewId="0" rightToLeft="1"/></sheetViews>
  <cols><col min="1" max="1" width="32" customWidth="1"/><col min="2" max="2" width="28" customWidth="1"/><col min="3" max="3" width="16" customWidth="1"/><col min="4" max="5" width="26" customWidth="1"/><col min="6" max="6" width="36" customWidth="1"/><col min="7" max="10" width="27" customWidth="1"/></cols>
  <sheetData>${sheetRows}</sheetData>
  <autoFilter ref="A9:J${Math.max(9, 9 + order.items.length)}"/>
  <mergeCells count="1"><mergeCell ref="A1:J1"/></mergeCells>
</worksheet>`
}

export function createOrderInvoiceXlsx(order: OrderRecord): Uint8Array {
  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`),
    '_rels/.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`),
    'xl/workbook.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="Invoice" sheetId="1" r:id="rId1"/></sheets>
</workbook>`),
    'xl/_rels/workbook.xml.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`),
    'xl/styles.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2"><font><sz val="10"/><name val="Aptos"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Aptos"/></font></fonts>
  <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF155D47"/><bgColor indexed="64"/></patternFill></fill></fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`),
    'xl/worksheets/sheet1.xml': strToU8(invoiceSheet(order)),
  }
  return zipSync(files, { level: 6 })
}
