const account = { id: "user-1", name: "Marcos", email: "marcos@example.com", role: "user" };
const applicationUrl = "/api/partners/applications";

function openModal(user: typeof account | null = null, application: { businessName: string; status: string } | null = null) {
  if (user) cy.mockLoggedInSession(); else cy.mockGuestSession();
  cy.intercept("GET", applicationUrl, { user, application }).as("context");
  cy.visit("/parceiros");
  // /parceiros renders two PartnerApplicationModal instances; both issue the
  // contract GET on mount before either CTA is enabled.
  cy.wait("@context");
  cy.wait("@context");
  if (application) {
    cy.get('a[href="/parceiros/minha-pagina"]').contains("Minha página").should("be.visible");
    return;
  }
  cy.contains("button", "Ser parceiro").first().should("not.be.disabled").click();
  cy.wait("@context");
  cy.get("dialog[open]").as("modal");
}

function fillPartner() {
  cy.get('@modal').find('[name="businessName"]').type("Pousada do Sol");
  cy.get('@modal').find('[name="category"]').select("Pousada");
  cy.get('@modal').find('[name="contactName"]').clear().type("Marcos Garcia");
  cy.get('@modal').find('[name="contactPhone"]').type("11999999999");
  cy.get('@modal').find('[name="contactPhone"]').should("have.value", "(11) 99999-9999");
  cy.get('@modal').find('[name="emailConfirmed"]').check();
}

function fillNewAccount() {
  cy.get('@modal').find('[name="accountName"]').type("marcos");
  cy.get('@modal').find('[name="accountEmail"]').type(account.email);
  cy.get('@modal').find('[name="newPassword"]').type("SenhaForte123");
  cy.get('@modal').find('[name="confirmPassword"]').type("SenhaForte123");
  fillPartner();
}

const success = { statusCode: 201, body: { ok: true, application: { businessName: "Pousada do Sol", status: "pending" } } };

describe("contratação de parceiros", () => {
  it("abre as duas opções e fecha devolvendo o foco ao botão", () => {
    openModal();
    cy.get('@modal').contains("Já tenho cadastro").should("be.visible");
    cy.get('@modal').contains("Não tenho cadastro").should("be.visible");
    cy.get('@modal').find('button[aria-label="Fechar contratação de parceiros"]').click();
    cy.get("dialog[open]").should("not.exist");
    cy.focused().should("contain.text", "Ser parceiro");
  });

  it("reutiliza a conta conectada e confirma o e-mail somente leitura", () => {
    cy.intercept("POST", applicationUrl, success).as("apply");
    openModal(account);
    cy.get('@modal').contains("button", "Já tenho cadastro").click();
    cy.get('@modal').find('[name="contactEmail"]').should("have.value", account.email).and("have.attr", "readonly");
    cy.get('@modal').find('[name="newPassword"]').should("not.exist");
    fillPartner();
    // After POST, the real GET returns the new partnership to both CTAs.
    cy.intercept("GET", applicationUrl, { user: account, application: success.body.application });
    cy.get('@modal').contains("button", "Enviar solicitação de parceria").click();
    cy.wait("@apply").its("request.body").should("include", { businessName: "Pousada do Sol", category: "Pousada", contactName: "Marcos Garcia", contactEmail: account.email, contactPhone: "11999999999", emailConfirmed: true });
    cy.get('@modal').contains("Solicitação enviada!").should("be.visible");
    cy.get('@modal').contains("Aguardando análise").should("be.visible");
    cy.get('a[href="/parceiros/minha-pagina"]').filter((_, link) => !link.closest("dialog")).should("have.length.at.least", 1);
  });

  it("permite entrar na conta sem sair do modal", () => {
    openModal();
    cy.intercept("POST", "/api/auth/login", { user: account }).as("login");
    cy.intercept("GET", applicationUrl, { user: account, application: null }).as("authenticatedContext");
    cy.get('@modal').contains("button", "Já tenho cadastro").click();
    cy.get('@modal').find('[name="loginEmail"]').type(account.email);
    cy.get('@modal').find('[name="loginPassword"]').type("SenhaForte123");
    cy.get('@modal').contains("button", "Entrar e continuar").click();
    cy.wait("@login");
    cy.wait("@authenticatedContext");
    cy.get('@modal').find('[name="contactEmail"]').should("have.value", account.email);
    cy.get('@modal').find('[name="contactName"]').should("have.value", "Marcos");
    cy.location("pathname").should("eq", "/parceiros");
  });

  it("cria a conta e envia os dados do parceiro no mesmo formulário", () => {
    cy.intercept("POST", "/api/auth/register", { statusCode: 201, body: { user: account } }).as("register");
    cy.intercept("POST", applicationUrl, success).as("apply");
    openModal();
    cy.get('@modal').contains("button", "Não tenho cadastro").click();
    fillNewAccount();
    cy.get('@modal').contains("button", "Criar conta e solicitar parceria").click();
    cy.wait("@register").its("request.body").should("include", { name: "Marcos", email: account.email, password: "SenhaForte123" });
    cy.wait("@apply");
    cy.get('@modal').contains("Solicitação enviada!").should("be.visible");
  });

  it("não cria conta quando as senhas não conferem", () => {
    openModal();
    cy.get('@modal').contains("button", "Não tenho cadastro").click();
    fillNewAccount();
    cy.get('@modal').find('[name="confirmPassword"]').clear().type("OutraSenha123");
    cy.get('@modal').contains("button", "Criar conta e solicitar parceria").click();
    cy.get('@modal').find('[role="alert"]').should("contain.text", "As senhas não conferem.");
  });

  it("preserva a conta criada e permite repetir só a solicitação após falha", () => {
    let registrations = 0;
    cy.intercept("POST", "/api/auth/register", (request) => { registrations++; request.reply({ statusCode: 201, body: { user: account } }); }).as("register");
    cy.intercept("POST", applicationUrl, { statusCode: 500, body: { error: "Falha temporária. Tente novamente." } }).as("failedApply");
    openModal();
    cy.get('@modal').contains("button", "Não tenho cadastro").click();
    fillNewAccount();
    cy.get('@modal').contains("button", "Criar conta e solicitar parceria").click();
    cy.wait("@register");
    cy.wait("@failedApply");
    cy.get('@modal').contains("Sua conta foi criada.").should("exist");
    cy.get('@modal').find('[name="businessName"]').should("have.value", "Pousada do Sol");
    cy.get('@modal').find('[name="newPassword"]').should("not.exist");
    cy.intercept("POST", applicationUrl, success).as("retryApply");
    cy.get('@modal').contains("button", "Enviar solicitação de parceria").click();
    cy.wait("@retryApply");
    cy.get('@modal').contains("Solicitação enviada!").should("be.visible");
    cy.then(() => expect(registrations).to.eq(1));
  });

  it("direciona um e-mail já cadastrado para o login sem perder os dados do negócio", () => {
    cy.intercept("POST", "/api/auth/register", { statusCode: 409, body: { error: "Já existe uma conta cadastrada com este e-mail." } }).as("duplicate");
    openModal();
    cy.get('@modal').contains("button", "Não tenho cadastro").click();
    fillNewAccount();
    cy.get('@modal').contains("button", "Criar conta e solicitar parceria").click();
    cy.wait("@duplicate");
    cy.get('@modal').contains("button", "Já tenho cadastro: entrar na minha conta").click();
    cy.get('@modal').find('[name="loginEmail"]').should("have.value", account.email);
    cy.get('@modal').find('[name="loginPassword"]').should("have.value", "");
  });

  it("troca o CTA por Minha página quando já existe uma parceria", () => {
    openModal(account, { businessName: "Pousada do Sol", status: "approved" });
    cy.get('a[href="/parceiros/minha-pagina"]').contains("Minha página").should("be.visible");
    cy.contains("button", "Ser parceiro").should("not.exist");
    cy.get("dialog[open]").should("not.exist");
  });

  it("mantém o modal utilizável em uma tela pequena", () => {
    cy.viewport(390, 844);
    openModal();
    cy.get('@modal').contains("button", "Não tenho cadastro").click();
    cy.get('@modal').find('[name="accountName"]').should("be.visible");
    cy.get('@modal').then(($dialog) => {
      expect($dialog[0].scrollWidth).to.be.at.most($dialog[0].clientWidth);
      const bounds = $dialog[0].getBoundingClientRect();
      expect(bounds.width).to.be.at.most(390);
      expect(bounds.height).to.be.at.most(844);
    });
    cy.get('@modal').contains("button", "Criar conta e solicitar parceria").scrollIntoView().should("be.visible");
  });

  it("permite recuperar uma falha ao carregar a sessão", () => {
    cy.mockGuestSession();
    cy.intercept("GET", applicationUrl, { statusCode: 500, body: { error: "Não foi possível carregar seus dados." } }).as("loadError");
    cy.visit("/parceiros");
    cy.wait("@loadError");
    cy.wait("@loadError");
    cy.contains("button", "Ser parceiro").first().should("not.be.disabled").click();
    cy.wait("@loadError");
    cy.get("dialog[open]").contains("Não foi possível carregar seus dados.").should("be.visible");
    cy.intercept("GET", applicationUrl, { user: null, application: null }).as("retryContext");
    cy.get("dialog[open]").contains("button", "Tentar novamente").click();
    cy.wait("@retryContext");
    cy.get("dialog[open]").contains("Já tenho cadastro").should("be.visible");
  });
});
