import { foraDaAreaDeEntrega } from './lib/erros.mjs';

export const RAIO_MAXIMO_KM = 15;
const TAXA_BASE_CENTAVOS = 500; // até 2 km
const TAXA_POR_KM_EXTRA_CENTAVOS = 150;
const FRETE_GRATIS_A_PARTIR_CENTAVOS = 10000; // pedidos de R$ 100 ou mais

// Calcula a taxa de entrega e a previsão de chegada.
export const handler = async (pedido) => {
  const km = pedido.endereco.distanciaKm;
  if (km > RAIO_MAXIMO_KM) {
    throw foraDaAreaDeEntrega(`Endereço a ${km} km; entregamos em até ${RAIO_MAXIMO_KM} km.`);
  }

  const freteGratis = pedido.validacao.subtotalCentavos >= FRETE_GRATIS_A_PARTIR_CENTAVOS;
  const kmExtra = Math.max(0, Math.ceil(km - 2));
  const taxaCentavos = freteGratis ? 0 : TAXA_BASE_CENTAVOS + kmExtra * TAXA_POR_KM_EXTRA_CENTAVOS;

  const preparoMin = Math.ceil(pedido.restaurante.tempoPreparoSegundos / 60);
  const trajetoMin = Math.ceil(km * 4); // ~15 km/h no trânsito urbano

  return {
    taxaCentavos,
    freteGratis,
    tempoEstimadoMin: preparoMin + trajetoMin + 5,
  };
};
