// O campo `name` do erro vira o "Error" que a máquina de estados enxerga,
// e é por ele que os blocos Retry/Catch fazem a correspondência.

class ErroDeNegocio extends Error {
  constructor(name, message) {
    super(message);
    this.name = name;
  }
}

export const pedidoInvalido = (msg) => new ErroDeNegocio('PedidoInvalido', msg);
export const foraDaAreaDeEntrega = (msg) => new ErroDeNegocio('ForaDaAreaDeEntrega', msg);
export const pagamentoRecusado = (msg) => new ErroDeNegocio('PagamentoRecusado', msg);
