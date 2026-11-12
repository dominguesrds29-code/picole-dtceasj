// Utilitário de formatação de moeda brasileira (Real - R$) com vírgula

export function formatCurrency(value: number): string {
  return (value || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

// Retorna apenas o número formatado com vírgula, ex: "2,00"
export function formatMoneyNumber(value: number): string {
  return (value || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
