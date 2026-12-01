import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
import { formatRupiah } from "@/lib/money";
import type { BillDto } from "@/lib/bill-schemas";

const styles = StyleSheet.create({
  page: {
    padding: 48,
    fontFamily: "Helvetica",
    fontSize: 11,
    color: "#0f172a",
  },
  title: {
    fontSize: 20,
    fontWeight: 700,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 12,
    color: "#475569",
    marginBottom: 28,
  },
  section: {
    marginBottom: 18,
  },
  label: {
    fontSize: 9,
    color: "#64748b",
    marginBottom: 3,
  },
  value: {
    fontSize: 12,
    marginBottom: 10,
  },
  amount: {
    marginTop: 16,
    padding: 14,
    backgroundColor: "#f1f5f9",
  },
  totalLabel: {
    fontSize: 10,
    color: "#475569",
  },
  total: {
    fontSize: 18,
    fontWeight: 700,
    marginTop: 5,
  },
  footer: {
    marginTop: 30,
    fontSize: 9,
    color: "#64748b",
  },
});

function BillPage({ bill }: { bill: BillDto }) {
  return (
    <Page size="A4" style={styles.page}>
      <Text style={styles.title}>Tagihan Retribusi Sampah</Text>
      <Text style={styles.subtitle}>{bill.documentNumber}</Text>
      <View style={styles.section}>
        <Text style={styles.label}>Pelanggan</Text>
        <Text style={styles.value}>
          {bill.customerName} · {bill.customerCode}
        </Text>
        <Text style={styles.label}>Alamat</Text>
        <Text style={styles.value}>{bill.customerAddress}</Text>
        <Text style={styles.label}>Wilayah dan kategori</Text>
        <Text style={styles.value}>
          {bill.regionName} · {bill.categoryName}
        </Text>
        <Text style={styles.label}>Periode</Text>
        <Text style={styles.value}>{bill.period}</Text>
        <Text style={styles.label}>Jatuh tempo</Text>
        <Text style={styles.value}>{bill.dueDate}</Text>
      </View>
      <View style={styles.amount}>
        <Text style={styles.totalLabel}>Pokok tagihan</Text>
        <Text>{formatRupiah(bill.amountRupiah)}</Text>
        {bill.lateFeeRupiah > 0 ? (
          <>
            <Text style={styles.totalLabel}>Denda</Text>
            <Text>{formatRupiah(bill.lateFeeRupiah)}</Text>
          </>
        ) : null}
        {bill.paidRupiah > 0 ? (
          <>
            <Text style={styles.totalLabel}>Sudah dibayar</Text>
            <Text>{formatRupiah(bill.paidRupiah)}</Text>
          </>
        ) : null}
        <Text style={styles.totalLabel}>Sisa tagihan</Text>
        <Text style={styles.total}>{formatRupiah(bill.remainingRupiah)}</Text>
      </View>
      <Text style={styles.footer}>
        Dokumen diterbitkan oleh E-RESIK TELUK. Simpan dokumen ini sebagai bukti
        informasi tagihan.
      </Text>
    </Page>
  );
}

export async function renderBillPdf(bills: BillDto[]): Promise<Buffer> {
  if (bills.length === 0) {
    throw new RangeError("PDF tagihan memerlukan setidaknya satu tagihan.");
  }

  return renderToBuffer(
    <Document title="Tagihan Retribusi Sampah">
      {bills.map((bill) => (
        <BillPage key={bill.id} bill={bill} />
      ))}
    </Document>,
  );
}
