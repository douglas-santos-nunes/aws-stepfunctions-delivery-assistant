import { randomUUID } from 'node:crypto';
import { formatarReais } from './lib/catalogo.mjs';
import { pagamentoRecusado } from './lib/erros.mjs';

// Limite simulado para mostrar o caminho de pagamento recusado.
export const LIMITE_CARTAO_CENTAVOS = 30000;

// Simula a cobrança. Nenhum pagamento real é feito.
export const handler = async (pedido) => {
  const totalCentavos = pedido.validacao.subtotalCentavos + pedido.entrega.taxaCentavos;
  const { metodo, trocoPara } = pedido.pagamento;

  if (metodo === 'cartao' && totalCentavos > LIMITE_CARTAO_CENTAVOS) {
    throw pagamentoRecusado(`Cartão recusado: ${formatarReais(totalCentavos)} passa do limite disponível.`);
  }
  if (metodo === 'dinheiro' && trocoPara !== undefined && trocoPara * 100 < totalCentavos) {
    throw pagamentoRecusado(`Troco para ${formatarReais(trocoPara * 100)} não cobre o total de ${formatarReais(totalCentavos)}.`);
  }

  return {
    status: metodo === 'dinheiro' ? 'PAGAR_NA_ENTREGA' : 'APROVADO',
    transacaoId: randomUUID(),
    totalCentavos,
    totalFormatado: formatarReais(totalCentavos),
  };
};
