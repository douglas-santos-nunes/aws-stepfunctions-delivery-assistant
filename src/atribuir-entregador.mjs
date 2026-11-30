const ENTREGADORES = [
  { nome: 'Carlos', veiculo: 'moto' },
  { nome: 'Juliana', veiculo: 'moto' },
  { nome: 'Rafael', veiculo: 'bicicleta' },
  { nome: 'Patrícia', veiculo: 'carro' },
];

// Escolhe um entregador. Distâncias curtas preferem bicicleta.
// A escolha depende do pedidoId, então reexecutar o mesmo pedido dá o mesmo entregador.
export const handler = async (pedido) => {
  const candidatos =
    pedido.endereco.distanciaKm <= 3
      ? ENTREGADORES
      : ENTREGADORES.filter((e) => e.veiculo !== 'bicicleta');

  const hash = [...pedido.pedidoId].reduce((soma, c) => soma + c.charCodeAt(0), 0);
  return candidatos[hash % candidatos.length];
};
