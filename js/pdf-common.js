/**
 * PDF COMMON
 * Gaya dan tata letak bersama untuk semua laporan PDF (jurnal dan nilai tugas),
 * agar tampilannya seragam: judul, blok identitas, header tabel, lebar kolom, tanda tangan.
 */
const PDFKit = (function () {
  "use strict";

  const SIDE = 14; // margin kiri/kanan minimal (mm)

  const HEAD = { fillColor: [30, 58, 95], textColor: 255, fontStyle: "bold", halign: "center", valign: "middle" };
  const FOOT = { fillColor: [241, 245, 249], textColor: 20, fontStyle: "bold", halign: "center", valign: "middle" };

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

  /** Jumlah kolom data (tugas / pertemuan) per tabel; selebihnya dipindah ke tabel baru di lembar baru. */
  const CHUNK = 12;

  /** Memecah daftar menjadi bagian berisi paling banyak `size` item (minimal satu bagian). */
  function chunk(list, size) {
    const out = [];
    for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
    return out.length ? out : [[]];
  }

  /**
   * Menghitung lebar kolom tabel matriks (nama + kolom data), rata kiri.
   * Kolom nama dibuat cukup lebar agar nama panjang tidak terpotong, lalu kolom data
   * menyesuaikan sisa ruang sehingga CHUNK kolom tetap muat dalam satu lembar.
   */
  function matrixLayout(pw, o) {
    const usable = pw - SIDE * 2;
    const need = clamp(o.maxNameChars * 2.15 + 7, o.nameMin || 45, o.nameMax || 95);
    const room = usable - o.fixed - o.nData * o.dataMin;
    const nameW = Math.max(36, Math.min(need, room));
    const dataW = o.nData ? clamp((usable - o.fixed - nameW) / o.nData, o.dataMin, o.dataMax) : 0;
    return { nameW: nameW, dataW: dataW, tableW: o.fixed + nameW + dataW * o.nData, side: SIDE, usable: usable };
  }

  function margin(side) { return { left: side, right: side, bottom: SIDE }; }

  function title(doc, pw, text, school) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text(text, pw / 2, 14, { align: "center" });
    doc.setFontSize(11);
    doc.text(String(school).toUpperCase(), pw / 2, 20, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
  }

  /** Mencetak blok identitas dan mengembalikan posisi y untuk tabel berikutnya. */
  function infoBlock(doc, rows) {
    rows.forEach(function (row, i) {
      doc.text(row[0], SIDE, 30 + i * 5.5);
      doc.text(": " + row[1], 48, 30 + i * 5.5);
    });
    return 30 + rows.length * 5.5 + 2;
  }

  /** Pindah halaman bila sisa ruang kurang dari `need`; mengembalikan y yang dipakai. */
  function ensureSpace(doc, y, need) {
    const ph = doc.internal.pageSize.getHeight();
    if (y + need > ph - SIDE) { doc.addPage(); return 16; }
    return y;
  }

  /** Judul bagian + catatan kecil; mengembalikan y awal tabel. */
  function section(doc, y, text, notes, x) {
    x = x === undefined ? SIDE : x;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text(text, x, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    (notes || []).forEach(function (n, i) { doc.text(n, x, y + 5.5 + i * 4.5); });
    doc.setFontSize(10);
    return y + 4 + (notes && notes.length ? 1.5 + notes.length * 4.5 : 0);
  }

  function signature(doc, pw, y, guru) {
    y = ensureSpace(doc, y, 38);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text("Guru Mata Pelajaran,", pw - 70, y);
    doc.setFont("helvetica", "bold");
    doc.text(guru, pw - 70, y + 24);
    return y + 26;
  }

  function pageNumbers(doc, pw, ph) {
    const pages = doc.internal.getNumberOfPages();
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      doc.text("Halaman " + i + " dari " + pages, pw - SIDE, ph - 7, { align: "right" });
    }
  }

  return {
    SIDE: SIDE, CHUNK: CHUNK, chunk: chunk, HEAD: HEAD, FOOT: FOOT, matrixLayout: matrixLayout, margin: margin, title: title, infoBlock: infoBlock,
    ensureSpace: ensureSpace, section: section, signature: signature, pageNumbers: pageNumbers
  };
})();