/**
 * Gera o "Pix Copia e Cola" (BR Code estático, padrão EMV do Banco Central) com valor e identificador.
 * Não há intermediário: o cliente paga direto na chave da loja e a pizzaria confere o recebimento.
 */
export type PixKeyType = "cpf" | "cnpj" | "email" | "phone" | "random";

function tlv(id: string, value: string) {
  return `${id}${value.length.toString().padStart(2, "0")}${value}`;
}

function ascii(s: string, max: number) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9 .\-]/g, "")
    .toUpperCase()
    .trim()
    .slice(0, max);
}

export function crc16(payload: string) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function normalizePixKey(type: PixKeyType, key: string) {
  const k = key.trim();
  if (type === "cpf" || type === "cnpj") return k.replace(/\D/g, "");
  if (type === "phone") {
    const d = k.replace(/\D/g, "");
    return d.startsWith("55") && d.length > 11 ? `+${d}` : `+55${d}`;
  }
  if (type === "email") return k.toLowerCase();
  return k;
}

export function buildPixPayload(opts: { keyType: PixKeyType; key: string; merchantName: string; merchantCity: string; amountCents: number; txid: string; description?: string }) {
  const gui = tlv("00", "br.gov.bcb.pix") + tlv("01", normalizePixKey(opts.keyType, opts.key)) + (opts.description ? tlv("02", ascii(opts.description, 40)) : "");
  const txid = opts.txid.replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";
  let payload =
    tlv("00", "01") +
    tlv("26", gui) +
    tlv("52", "0000") +
    tlv("53", "986") +
    (opts.amountCents > 0 ? tlv("54", (opts.amountCents / 100).toFixed(2)) : "") +
    tlv("58", "BR") +
    tlv("59", ascii(opts.merchantName, 25) || "LOJA") +
    tlv("60", ascii(opts.merchantCity, 15) || "BRASIL") +
    tlv("62", tlv("05", txid));
  payload += "6304";
  return payload + crc16(payload);
}
