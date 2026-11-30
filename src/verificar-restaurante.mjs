import { RESTAURANTES } from './lib/catalogo.mjs';

const horaEmSaoPaulo = (data) =>
  Number(
    new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      hour: 'numeric',
      hourCycle: 'h23',
    }).format(data),
  );

// Informa se o restaurante está aberto agora (horário de Brasília).
// `agora` existe só para os testes conseguirem fixar o horário.
export const handler = async (pedido, _context, agora = new Date()) => {
  const restaurante = RESTAURANTES[pedido.restauranteId];
  const hora = horaEmSaoPaulo(agora);

  return {
    nome: restaurante.nome,
    aberto: hora >= restaurante.abre && hora < restaurante.fecha,
    horario: `${restaurante.abre}h às ${restaurante.fecha}h`,
    tempoPreparoSegundos: restaurante.tempoPreparoSegundos,
  };
};
