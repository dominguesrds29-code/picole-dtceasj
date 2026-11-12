// Utilitário para gerar o código Pix Copia e Cola (Padrão BACEN / EMV)

function formatEMV(id: string, value: string): string {
  const len = value.length.toString().padStart(2, '0');
  return `${id}${len}${value}`;
}

// CRC16-CCITT (0x1021)
function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export interface PixParams {
  key: string;
  name: string;
  city: string;
  amount?: number;
  txId?: string;
  description?: string;
}

export function generatePixPayload({
  key,
  name,
  city = 'BRASIL',
  amount,
  txId = '***',
  description = 'Picole',
}: PixParams): string {
  // Limpar e sanitizar
  const cleanKey = key.trim();
  const cleanName = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .slice(0, 25);
  const cleanCity = city
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .slice(0, 15);
  const cleanTxId = (txId || '***').replace(/[^a-zA-Z0-9]/g, '').slice(0, 25) || '***';

  // 00: Formato
  let payload = formatEMV('00', '01');

  // 26: Informações da Conta (Pix)
  let accountInfo = formatEMV('00', 'br.gov.bcb.pix');
  accountInfo += formatEMV('01', cleanKey);
  if (description) {
    accountInfo += formatEMV('02', description.slice(0, 40));
  }
  payload += formatEMV('26', accountInfo);

  // 52: MCC
  payload += formatEMV('52', '0000');

  // 53: Moeda (986 = BRL)
  payload += formatEMV('53', '986');

  // 54: Valor
  if (amount && amount > 0) {
    payload += formatEMV('54', amount.toFixed(2));
  }

  // 58: País
  payload += formatEMV('58', 'BR');

  // 59: Nome do Beneficiário
  payload += formatEMV('59', cleanName || 'RESPONSAVEL');

  // 60: Cidade
  payload += formatEMV('60', cleanCity || 'CIDADE');

  // 62: Campo adicional (TxID)
  const additionalData = formatEMV('05', cleanTxId);
  payload += formatEMV('62', additionalData);

  // 63: CRC16
  const payloadToCrc = `${payload}6304`;
  const checksum = crc16(payloadToCrc);

  return `${payloadToCrc}${checksum}`;
}
