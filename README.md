# 🛵 Assistente de Delivery com AWS Step Functions

Um assistente simples de delivery em que o **AWS Step Functions** orquestra o pedido do começo ao fim: valida os dados, confere se o restaurante está aberto, calcula a taxa de entrega, cobra, espera o preparo, escolhe o entregador e avisa o cliente.

Cada etapa é uma função **AWS Lambda** (Node.js 22) e as notificações saem por um tópico **Amazon SNS**. Tudo é criado com um único template do **AWS SAM**.

> Projeto de estudo. O pagamento é **simulado**: nenhuma cobrança real é feita.

---

## 🔀 Fluxo da máquina de estados

```mermaid
flowchart TD
    A([Início]) --> V[ValidarPedido]
    V -->|PedidoInvalido| X[ExtrairMotivo]
    V --> R[VerificarRestaurante]
    R --> C{RestauranteAberto?}
    C -->|não| F[RestauranteFechado]
    C -->|sim| E[CalcularEntrega]
    E -->|ForaDaAreaDeEntrega| X
    E --> P[ProcessarPagamento]
    P -->|PagamentoRecusado| X
    P --> W[[PrepararPedido - Wait]]
    W --> T[AtribuirEntregador]
    T --> N[NotificarCliente - SNS]
    N --> S([ResumoDoPedido ✅])
    X --> NF[NotificarFalha - SNS]
    F --> NF
    NF --> K([PedidoCancelado ❌])
```

| Estado | Tipo | O que faz |
|---|---|---|
| `ValidarPedido` | Task (Lambda) | Confere cliente, itens, endereço e forma de pagamento; calcula o subtotal pelo cardápio |
| `VerificarRestaurante` | Task (Lambda) | Diz se o restaurante está aberto no horário de Brasília |
| `RestauranteAberto?` | Choice | Segue o pedido ou desvia para o cancelamento |
| `CalcularEntrega` | Task (Lambda) | Taxa (R$ 5 até 2 km + R$ 1,50 por km extra, grátis acima de R$ 100) e previsão de chegada; recusa acima de 15 km |
| `ProcessarPagamento` | Task (Lambda) | Simula Pix, cartão (limite de R$ 300) ou dinheiro (confere o troco) |
| `PrepararPedido` | Wait | Espera o tempo de preparo do restaurante |
| `AtribuirEntregador` | Task (Lambda) | Escolhe o entregador; bicicleta só para até 3 km |
| `NotificarCliente` / `NotificarFalha` | Task (SNS) | Integração direta com o SNS, sem Lambda |
| `ExtrairMotivo` | Pass | Usa `States.StringToJson` para ler a mensagem do erro |
| `PedidoCancelado` | Fail | Encerra a execução com erro |

### Conceitos do Step Functions usados

- **Task, Choice, Wait, Pass, Succeed/Fail**: os principais tipos de estado.
- **Retry** com backoff exponencial para erros temporários da Lambda.
- **Catch** com erros de negócio próprios (`PedidoInvalido`, `ForaDaAreaDeEntrega`, `PagamentoRecusado`). O `name` do erro lançado na Lambda é o que o Catch compara.
- **ResultPath** para ir acumulando o resultado de cada etapa no mesmo JSON.
- **Integração direta** com o SNS (`arn:aws:states:::sns:publish`).
- **Funções intrínsecas**: `States.Format` e `States.StringToJson`.
- **Standard Workflow**: cobrado por transição de estado e com histórico de cada execução no console.

---

## 📁 Estrutura

```
├── template.yaml               # Infraestrutura (SAM)
├── statemachine/
│   └── delivery.asl.json       # Definição da máquina de estados (ASL)
├── src/                        # Lambdas
│   ├── validar-pedido.mjs
│   ├── verificar-restaurante.mjs
│   ├── calcular-entrega.mjs
│   ├── processar-pagamento.mjs
│   ├── atribuir-entregador.mjs
│   └── lib/                    # Catálogo de restaurantes e erros
├── exemplos/                   # Pedidos de exemplo para testar
└── test/                       # Testes (node --test)
```

---

## 🚀 Como fazer o deploy

Pré-requisitos: conta AWS, [AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) configurada e [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html).

```bash
sam build
sam deploy --guided
```

No `--guided`, informe um nome de stack (ex.: `delivery-assistente`), a região e, se quiser receber as notificações, um e-mail em `EmailNotificacao`. A AWS envia um e-mail de confirmação da inscrição no SNS: clique no link para começar a receber.

Ao final, o SAM mostra o `StateMachineArn` nos outputs.

## ▶️ Como testar

**Pelo console:** abra *Step Functions → delivery-assistente → Iniciar execução* e cole o conteúdo de um arquivo de `exemplos/`. O console mostra o grafo com o caminho percorrido.

**Pela CLI:**

```bash
aws stepfunctions start-execution \
  --state-machine-arn <StateMachineArn> \
  --input file://exemplos/pedido-valido.json
```

| Exemplo | Resultado esperado |
|---|---|
| `pedido-valido.json` | ✅ Sai para entrega. Total R$ 79,00, previsão de 20 min |
| `pedido-item-invalido.json` | ❌ Item não existe no cardápio |
| `pedido-fora-da-area.json` | ❌ Endereço a 22 km (limite de 15 km) |
| `pedido-cartao-recusado.json` | ❌ Cartão recusado (R$ 336,00 passa do limite) |
| `pedido-pizzaria.json` | ✅ das 18h às 23h, ❌ fora desse horário |

## 🧪 Testes locais

Os testes das Lambdas e a checagem da definição da máquina de estados rodam só com o Node.js 22 ou mais novo, sem instalar dependências:

```bash
npm test
```

## 🧹 Removendo os recursos

```bash
sam delete
```

---

## 💰 Custos

Para os testes deste projeto, o uso fica dentro do nível gratuito da AWS: 4.000 transições de estado por mês no Step Functions, 1 milhão de invocações de Lambda e 1.000 e-mails no SNS.
