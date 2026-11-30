// Catálogo fixo de restaurantes usado pela demonstração.
// Preços em centavos para evitar erros de arredondamento.

export const RESTAURANTES = {
  'pizzaria-bella': {
    nome: 'Pizzaria Bella',
    abre: 18,
    fecha: 23,
    tempoPreparoSegundos: 20,
    cardapio: {
      'PZ-MUS': { nome: 'Pizza de muçarela', precoCentavos: 4500 },
      'PZ-CAL': { nome: 'Pizza calabresa', precoCentavos: 4990 },
      'REF-LAT': { nome: 'Refrigerante lata', precoCentavos: 600 },
    },
  },
  'lanchonete-24h': {
    nome: 'Lanchonete 24h',
    abre: 0,
    fecha: 24,
    tempoPreparoSegundos: 10,
    cardapio: {
      'LN-XBG': { nome: 'X-Burguer', precoCentavos: 2800 },
      'LN-BAT': { nome: 'Batata frita', precoCentavos: 1500 },
      'LN-SUC': { nome: 'Suco natural', precoCentavos: 900 },
    },
  },
};

export const METODOS_PAGAMENTO = ['pix', 'cartao', 'dinheiro'];

export function formatarReais(centavos) {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}
