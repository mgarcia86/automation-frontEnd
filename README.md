# automation-frontEnd

Suíte de testes E2E do TripIzzy usando Cypress. Este repositório contém somente os testes; a aplicação deve estar disponível em uma URL acessível pelo runner.

## Instalação

```bash
npm ci
```

## Execução contra o TripIzzy local

Em um terminal, no projeto da aplicação:

```bash
npm run build
npm run start -- -H 127.0.0.1 -p 3200
```

Em outro terminal, neste projeto:

```bash
CYPRESS_BASE_URL=http://127.0.0.1:3200 ADMIN_AUTH_SECRET='segredo-com-pelo-menos-32-caracteres' npm run cy:run
```

Para executar uma spec específica:

```bash
npm run cy:run:spec -- cypress/e2e/specs/home-destinos.cy.ts
```

A URL nunca deve ser `*`. Use `CYPRESS_BASE_URL` com protocolo e hostname válidos, por exemplo `http://127.0.0.1:3200`.

No GitHub Actions, o workflow recebe `base_url` como input e `ADMIN_AUTH_SECRET` como secret. Para staging, o valor de `ADMIN_AUTH_SECRET` deve ser exatamente o mesmo segredo configurado na aplicação TripIzzy em staging. O workflow ativa explicitamente `CYPRESS_ALLOW_REMOTE_ADMIN_SESSION=true` para permitir o fluxo administrativo remoto.
