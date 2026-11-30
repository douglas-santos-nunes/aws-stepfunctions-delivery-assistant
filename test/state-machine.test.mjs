import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const asl = JSON.parse(
  readFileSync(new URL('../statemachine/delivery.asl.json', import.meta.url), 'utf8'),
);
const template = readFileSync(new URL('../template.yaml', import.meta.url), 'utf8');
const estados = asl.States;

function destinos(estado) {
  const alvos = [];
  if (estado.Next) alvos.push(estado.Next);
  if (estado.Default) alvos.push(estado.Default);
  for (const c of estado.Choices ?? []) alvos.push(c.Next);
  for (const c of estado.Catch ?? []) alvos.push(c.Next);
  return alvos;
}

test('StartAt e todas as transições apontam para estados existentes', () => {
  assert.ok(estados[asl.StartAt]);
  for (const [nome, estado] of Object.entries(estados)) {
    for (const alvo of destinos(estado)) {
      assert.ok(estados[alvo], `${nome} aponta para "${alvo}", que não existe`);
    }
  }
});

test('todo estado é alcançável a partir do StartAt', () => {
  const visitados = new Set();
  const fila = [asl.StartAt];
  while (fila.length) {
    const atual = fila.shift();
    if (visitados.has(atual)) continue;
    visitados.add(atual);
    fila.push(...destinos(estados[atual]));
  }
  assert.deepEqual([...visitados].sort(), Object.keys(estados).sort());
});

test('estados que não são terminais têm Next (ou são Choice)', () => {
  for (const [nome, estado] of Object.entries(estados)) {
    const terminal = estado.End || ['Succeed', 'Fail', 'Choice'].includes(estado.Type);
    assert.ok(terminal || estado.Next, `${nome} não tem Next nem End`);
  }
});

test('cada placeholder ${...} da ASL é preenchido no template SAM', () => {
  const placeholders = new Set(
    [...JSON.stringify(asl).matchAll(/\$\{(\w+)\}/g)].map((m) => m[1]),
  );
  assert.ok(placeholders.size > 0);
  for (const p of placeholders) {
    assert.match(template, new RegExp(`^\\s+${p}:`, 'm'), `${p} não está em DefinitionSubstitutions`);
  }
});

test('cada Handler do template aponta para um arquivo em src/', () => {
  const handlers = [...template.matchAll(/Handler:\s*([\w-]+)\.handler/g)].map((m) => m[1]);
  assert.equal(handlers.length, 5);
  for (const arquivo of handlers) {
    assert.doesNotThrow(() => readFileSync(new URL(`../src/${arquivo}.mjs`, import.meta.url)));
  }
});

test('Subject das notificações SNS é ASCII (exigência do SNS)', () => {
  for (const estado of Object.values(estados)) {
    const subject = estado.Parameters?.Subject;
    if (subject) assert.match(subject, /^[\x20-\x7E]+$/, `Subject com caractere não ASCII: ${subject}`);
  }
});

test('os erros tratados nos Catch são os mesmos lançados pelas Lambdas', () => {
  const erros = readFileSync(new URL('../src/lib/erros.mjs', import.meta.url), 'utf8');
  const lancados = new Set([...erros.matchAll(/new ErroDeNegocio\('(\w+)'/g)].map((m) => m[1]));
  const tratados = new Set(
    Object.values(estados).flatMap((e) => (e.Catch ?? []).flatMap((c) => c.ErrorEquals)),
  );
  assert.deepEqual([...tratados].sort(), [...lancados].sort());
});
