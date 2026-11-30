import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { handler as validarPedido } from '../src/validar-pedido.mjs';
import { handler as verificarRestaurante } from '../src/verificar-restaurante.mjs';
import { handler as calcularEntrega } from '../src/calcular-entrega.mjs';
import { handler as processarPagamento } from '../src/processar-pagamento.mjs';
import { handler as atribuirEntregador } from '../src/atribuir-entregador.mjs';

const exemplo = (nome) =>
  JSON.parse(readFileSync(new URL(`../exemplos/${nome}.json`, import.meta.url), 'utf8'));

const semEspacoEspecial = (texto) => texto.replace(/\s/g, ' ');

// Reproduz o caminho feliz da máquina de estados: cada resultado vai para o
// mesmo campo que o ResultPath do estado correspondente.
async function executarFluxo(pedido, agora) {
  const estado = structuredClone(pedido);
  estado.validacao = await validarPedido(estado);
  estado.restaurante = await verificarRestaurante(estado, {}, agora);
  if (!estado.restaurante.aberto) return { ...estado, cancelado: 'RestauranteFechado' };
  estado.entrega = await calcularEntrega(estado);
  estado.pagamentoResultado = await processarPagamento(estado);
  estado.entregador = await atribuirEntregador(estado);
  return estado;
}

const MEIO_DIA_BRT = new Date('2026-11-30T15:00:00Z');
const OITO_DA_NOITE_BRT = new Date('2026-11-30T23:00:00Z');

test('pedido válido chega ao fim com os valores do README', async () => {
  const r = await executarFluxo(exemplo('pedido-valido'), MEIO_DIA_BRT);
  assert.equal(r.validacao.subtotalCentavos, 7100);
  assert.equal(r.entrega.taxaCentavos, 800);
  assert.equal(r.entrega.tempoEstimadoMin, 20);
  assert.equal(semEspacoEspecial(r.pagamentoResultado.totalFormatado), 'R$ 79,00');
  assert.equal(r.pagamentoResultado.status, 'APROVADO');
  assert.equal(r.entregador.veiculo === 'bicicleta', false, '3,5 km não pode ir de bicicleta');
});

test('item fora do cardápio gera PedidoInvalido', async () => {
  await assert.rejects(validarPedido(exemplo('pedido-item-invalido')), {
    name: 'PedidoInvalido',
    message: /PZ-MUS/,
  });
});

test('validação recusa quantidade e pagamento inválidos', async () => {
  const base = exemplo('pedido-valido');
  await assert.rejects(validarPedido({ ...base, itens: [{ codigo: 'LN-XBG', quantidade: 0 }] }), { name: 'PedidoInvalido' });
  await assert.rejects(validarPedido({ ...base, itens: [] }), { name: 'PedidoInvalido' });
  await assert.rejects(validarPedido({ ...base, pagamento: { metodo: 'boleto' } }), { name: 'PedidoInvalido' });
  await assert.rejects(validarPedido({ ...base, restauranteId: 'nao-existe' }), { name: 'PedidoInvalido' });
});

test('endereço a mais de 15 km gera ForaDaAreaDeEntrega', async () => {
  const pedido = exemplo('pedido-fora-da-area');
  pedido.validacao = await validarPedido(pedido);
  pedido.restaurante = await verificarRestaurante(pedido, {}, MEIO_DIA_BRT);
  await assert.rejects(calcularEntrega(pedido), { name: 'ForaDaAreaDeEntrega' });
});

test('cartão acima do limite gera PagamentoRecusado, com frete grátis', async () => {
  const pedido = exemplo('pedido-cartao-recusado');
  pedido.validacao = await validarPedido(pedido);
  pedido.restaurante = await verificarRestaurante(pedido, {}, MEIO_DIA_BRT);
  pedido.entrega = await calcularEntrega(pedido);
  assert.equal(pedido.entrega.freteGratis, true);
  await assert.rejects(processarPagamento(pedido), { name: 'PagamentoRecusado', message: /336,00/ });
});

test('troco insuficiente gera PagamentoRecusado', async () => {
  const pedido = {
    validacao: { subtotalCentavos: 4000 },
    entrega: { taxaCentavos: 500 },
    pagamento: { metodo: 'dinheiro', trocoPara: 20 },
  };
  await assert.rejects(processarPagamento(pedido), { name: 'PagamentoRecusado' });
  pedido.pagamento.trocoPara = 50;
  assert.equal((await processarPagamento(pedido)).status, 'PAGAR_NA_ENTREGA');
});

test('pizzaria abre às 18h e fecha às 23h (horário de Brasília)', async () => {
  const pedido = exemplo('pedido-pizzaria');
  assert.equal((await verificarRestaurante(pedido, {}, MEIO_DIA_BRT)).aberto, false);
  assert.equal((await verificarRestaurante(pedido, {}, OITO_DA_NOITE_BRT)).aberto, true);
  assert.equal((await verificarRestaurante(pedido, {}, new Date('2026-12-01T02:30:00Z'))).aberto, false); // 23h30
});

test('pedido da pizzaria fecha o fluxo à noite e cancela de dia', async () => {
  const noite = await executarFluxo(exemplo('pedido-pizzaria'), OITO_DA_NOITE_BRT);
  assert.equal(noite.entrega.taxaCentavos, 500);
  assert.equal(semEspacoEspecial(noite.pagamentoResultado.totalFormatado), 'R$ 66,90');

  const dia = await executarFluxo(exemplo('pedido-pizzaria'), MEIO_DIA_BRT);
  assert.equal(dia.cancelado, 'RestauranteFechado');
});
