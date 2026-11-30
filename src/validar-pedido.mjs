import { RESTAURANTES, METODOS_PAGAMENTO } from './lib/catalogo.mjs';
import { pedidoInvalido } from './lib/erros.mjs';

// Confere os dados do pedido e calcula o subtotal a partir do cardápio.
export const handler = async (pedido) => {
  const { pedidoId, cliente, restauranteId, itens, endereco, pagamento } = pedido ?? {};

  if (!pedidoId) throw pedidoInvalido('Pedido sem identificador (pedidoId).');
  if (!cliente?.nome) throw pedidoInvalido('Informe o nome do cliente.');

  const restaurante = RESTAURANTES[restauranteId];
  if (!restaurante) throw pedidoInvalido(`Restaurante "${restauranteId}" não encontrado.`);

  if (!Array.isArray(itens) || itens.length === 0) {
    throw pedidoInvalido('O pedido precisa ter pelo menos um item.');
  }

  const itensDetalhados = itens.map(({ codigo, quantidade }) => {
    const produto = restaurante.cardapio[codigo];
    if (!produto) throw pedidoInvalido(`Item "${codigo}" não existe no cardápio de ${restaurante.nome}.`);
    if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 20) {
      throw pedidoInvalido(`Quantidade inválida para "${codigo}": use um número inteiro de 1 a 20.`);
    }
    return {
      codigo,
      nome: produto.nome,
      quantidade,
      precoUnitarioCentavos: produto.precoCentavos,
      totalCentavos: produto.precoCentavos * quantidade,
    };
  });

  if (!endereco?.rua) throw pedidoInvalido('Informe a rua do endereço de entrega.');
  if (typeof endereco.distanciaKm !== 'number' || endereco.distanciaKm <= 0) {
    throw pedidoInvalido('Informe a distância de entrega em km (número maior que zero).');
  }

  if (!METODOS_PAGAMENTO.includes(pagamento?.metodo)) {
    throw pedidoInvalido(`Forma de pagamento inválida. Use: ${METODOS_PAGAMENTO.join(', ')}.`);
  }

  return {
    itens: itensDetalhados,
    subtotalCentavos: itensDetalhados.reduce((soma, item) => soma + item.totalCentavos, 0),
  };
};
