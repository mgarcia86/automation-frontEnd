const partnersUrl = "/api/admin/partners";

function partnerForPlan(plan: string | undefined) {
  return {
    user_id: `partner-${plan || "unknown"}`,
    business_name: `Pousada ${plan || "sem plano"}`,
    category: "Pousada",
    description: "Hospedagem para revisão administrativa.",
    contact_name: "Responsável Teste",
    contact_email: `${plan || "unknown"}@example.com`,
    contact_phone: "11999999999",
    website_url: "",
    social_url: "",
    rejection_reason: "",
    status: "pending",
    admin_granted: false,
    selected_plan: plan,
    plan_status: plan === "free" ? "pending" : "active",
    plan_price: plan === "free" ? 0 : plan === "basic" ? 14.90 : plan === "pro" ? 29.90 : null,
    plan_start_date: plan && plan !== "free" ? "2026-11-30" : null,
    plan_end_date: plan && plan !== "free" ? "2026-12-30" : null,
    // Visibility must follow the plan, not whether its subscription is active.
    subscription_status: plan === "free" ? "active" : "inactive",
    created_at: "2026-11-30T12:00:00.000Z",
    updated_at: "2026-11-30T12:00:00.000Z",
  };
}

const partners = ["free", "basic", "pro"].map(partnerForPlan);

function visitAdminPartners(records = partners) {
  cy.mockGuestSession();
  cy.intercept("GET", "/api/admin/session", { authenticated: true, user: { name: "Administrador", role: "admin" } }).as("adminSession");
  cy.intercept("GET", partnersUrl, { partners: records }).as("listPartners");
  cy.task<string>("admin:createLocalSession", null, { log: false }).then((session) => {
    cy.setCookie("tripizzy_admin_session", session, { httpOnly: true, sameSite: "lax", log: false });
  });
  cy.visit("/admin/partners");
  cy.wait("@adminSession");
  cy.wait("@listPartners");
  cy.contains("h1", "Parceiros").should("be.visible");
}

function checkReviewActions(isFree: boolean) {
  if (isFree) {
    cy.contains("button", "Aprovar e liberar").scrollIntoView().should("be.visible");
    cy.contains("button", /^Rejeitar$/).scrollIntoView().should("be.visible");
  } else {
    cy.contains("button", "Aprovar e liberar").should("not.exist");
    cy.contains("button", /^Rejeitar$/).should("not.exist");
  }
}

describe("administração de parceiros por plano", () => {
  afterEach(() => cy.clearCookie("tripizzy_admin_session", { log: false }));

  it("exibe aprovação e rejeição somente no card gratuito e preserva Retirar publicação", () => {
    visitAdminPartners();
    for (const partner of partners) {
      cy.contains("article", partner.business_name).within(() => {
        checkReviewActions(partner.selected_plan === "free");
        cy.contains("button", "Retirar publicação").should("be.visible");
      });
    }
  });

  it("aplica a mesma regra no modal de detalhes dos três planos", () => {
    visitAdminPartners();
    for (const partner of partners) {
      cy.contains("article", partner.business_name).contains("button", partner.business_name).click();
      cy.get('[role="dialog"][aria-labelledby="partner-review-title"]').within(() => {
        cy.contains("h2", partner.business_name).should("be.visible");
        checkReviewActions(partner.selected_plan === "free");
        cy.get('button[aria-label="Fechar detalhes"]').click();
      });
    }
  });

  it("exibe nome do plano, status e vigência sem presumir datas ausentes", () => {
    visitAdminPartners();
    const expectedNames = ["Gratuito", "Básico", "Pro"];
    partners.forEach((partner, index) => {
      cy.contains("article", partner.business_name).within(() => {
        cy.contains("dt", /^Plano$/).next("dd").should("have.text", expectedNames[index]);
        cy.contains("dt", "Status do plano").next("dd").should("have.text", index === 0 ? "Pendente" : "Ativo");
        cy.contains("dt", "Vigência do plano").next("dd").should("have.text", index === 0 ? "Não informada" : "30/11/2026 a 30/12/2026");
      });
    });
    cy.contains("article", "Pousada pro").contains("button", "Pousada pro").click();
    cy.get('[role="dialog"][aria-labelledby="partner-review-title"]').within(() => {
      cy.contains("dt", /^Plano$/).next("dd").should("have.text", "Pro");
      cy.contains("dt", "Vigência do plano").next("dd").should("have.text", "30/11/2026 a 30/12/2026");
    });
  });

  it("não trata um plano ausente como gratuito", () => {
    visitAdminPartners([partnerForPlan(undefined)]);
    cy.contains("article", "Pousada sem plano").within(() => checkReviewActions(false));
    cy.contains("button", "Pousada sem plano").click();
    cy.get('[role="dialog"][aria-labelledby="partner-review-title"]').within(() => checkReviewActions(false));
  });

  it("mantém a aprovação e liberação funcionando para o plano gratuito", () => {
    visitAdminPartners();
    cy.intercept("PATCH", partnersUrl, { profile: { ...partners[0], status: "approved", admin_granted: true } }).as("approvePartner");
    cy.contains("article", "Pousada free").contains("button", "Aprovar e liberar").click();
    cy.wait("@approvePartner").its("request.body").should("include", { userId: "partner-free", status: "approved", adminGranted: true });
    cy.contains("Parceiro Pousada free aprovado e página liberada.").should("be.visible");
    cy.contains("article", "Pousada free").within(() => {
      cy.contains("button", /^Rejeitar$/).should("be.visible");
      cy.contains("button", "Aprovar e liberar").should("not.exist");
      cy.contains("button", "Retirar publicação").should("be.visible");
    });
  });

  it("mantém a rejeição com motivo funcionando para o plano gratuito", () => {
    visitAdminPartners();
    cy.intercept("PATCH", partnersUrl, { deleted: true, emailSent: true }).as("rejectPartner");
    cy.contains("article", "Pousada free").contains("button", /^Rejeitar$/).click();
    cy.get('[role="dialog"][aria-labelledby="reject-partner-title"]').within(() => {
      cy.get("textarea").type("Dados de contato incompletos para análise.");
      cy.contains("button", "Rejeitar e enviar motivo").click();
    });
    cy.wait("@rejectPartner").its("request.body").should("include", { userId: "partner-free", status: "rejected", adminGranted: false, rejectionReason: "Dados de contato incompletos para análise." });
    cy.contains("article", "Pousada free").should("not.exist");
    cy.get("article").should("have.length", 2);
  });

  it("atualiza a vigência de um plano pago sem alterar preço ou outros parceiros", () => {
    visitAdminPartners();
    const updated = { ...partners[2], plan_start_date: "2026-12-01", plan_end_date: "2027-01-01" };
    cy.intercept("PATCH", partnersUrl, { profile: updated }).as("savePlan");
    cy.contains("article", "Pousada pro").contains("button", "Editar plano").click();
    cy.get('[role="dialog"][aria-labelledby="partner-plan-settings-title"]').within(() => {
      cy.get("#partner-plan-price").should("not.exist");
      cy.contains("Valor fixo: R$ 29,90 por mês").should("be.visible");
      cy.get("#partner-plan-start").clear().type("2026-12-01");
      cy.get("#partner-plan-end").should("have.attr", "readonly");
      cy.get("#partner-plan-end").should("have.value", "2027-01-01");
      cy.contains("button", "Salvar configurações").click();
    });
    cy.wait("@savePlan").its("request.body").should("deep.equal", { userId: "partner-pro", action: "update_plan", planStartDate: "2026-12-01", planEndDate: "2027-01-01" });
    cy.get('[aria-labelledby="partner-plan-settings-title"]').should("not.exist");
    cy.contains("Configurações do plano de Pousada pro atualizadas.").should("be.visible");
    cy.contains("article", "Pousada pro").within(() => {
      cy.contains("dt", "Valor do plano").next("dd").should("contain.text", "29,90");
      cy.contains("dt", "Vigência do plano").next("dd").should("have.text", "01/12/2026 a 01/01/2027");
      checkReviewActions(false);
    });
    cy.contains("article", "Pousada basic").contains("dt", "Valor do plano").next("dd").should("contain.text", "14,90");
  });

  it("abre a edição pelos detalhes e atualiza a vigência do modal após salvar", () => {
    visitAdminPartners();
    cy.intercept("PATCH", partnersUrl, { profile: { ...partners[1], plan_start_date: "2026-12-01", plan_end_date: "2027-01-01" } }).as("saveDetailsPlan");
    cy.contains("article", "Pousada basic").contains("button", "Pousada basic").click();
    cy.get('[aria-labelledby="partner-review-title"]').contains("button", "Editar plano").click();
    cy.get('[aria-labelledby="partner-plan-settings-title"]').within(() => {
      cy.get("#partner-plan-price").should("not.exist");
      cy.get("#partner-plan-start").clear().type("2026-12-01");
      cy.get("#partner-plan-end").should("have.value", "2027-01-01");
      cy.contains("button", "Salvar configurações").click();
    });
    cy.wait("@saveDetailsPlan");
    cy.get('[aria-labelledby="partner-review-title"]').contains("dt", "Valor do plano").next("dd").should("contain.text", "14,90");
    cy.get('[aria-labelledby="partner-review-title"]').contains("dt", "Vigência do plano").next("dd").should("contain.text", "01/12/2026 a 01/01/2027");
  });

  it("calcula o término como um mês após a contratação sem permitir edição manual", () => {
    visitAdminPartners();
    cy.contains("article", "Pousada pro").contains("button", "Editar plano").click();
    cy.get('[aria-labelledby="partner-plan-settings-title"]').within(() => {
      cy.get("#partner-plan-start").clear().type("2026-11-30");
      cy.get("#partner-plan-end").should("have.attr", "readonly");
      cy.get("#partner-plan-end").should("have.value", "2026-12-30");
      cy.get("#partner-plan-end").invoke("attr", "readonly").should("exist");
    });
  });

  it("mantém a vigência preenchida e mostra falhas de salvamento no formulário", () => {
    visitAdminPartners();
    cy.intercept("PATCH", partnersUrl, { statusCode: 500, body: { error: "Não foi possível salvar as configurações do plano." } }).as("failedPlanSave");
    cy.contains("article", "Pousada pro").contains("button", "Editar plano").click();
    cy.get('[aria-labelledby="partner-plan-settings-title"]').within(() => {
      cy.get("#partner-plan-price").should("not.exist");
      cy.get("#partner-plan-start").clear().type("2026-12-01");
      cy.contains("button", "Salvar configurações").click();
      cy.wait("@failedPlanSave");
      cy.get('[role="alert"]').should("contain.text", "Não foi possível salvar as configurações do plano.");
      cy.get("#partner-plan-start").should("have.value", "2026-12-01");
      cy.get("#partner-plan-end").should("have.value", "2027-01-01");
      cy.contains("button", "Salvar configurações").should("not.be.disabled");
    });
  });

  it("permite limpar a vigência sem presumir valores ou datas", () => {
    visitAdminPartners();
    cy.intercept("PATCH", partnersUrl, { profile: { ...partners[2], plan_start_date: null, plan_end_date: null } }).as("clearPlan");
    cy.contains("article", "Pousada pro").contains("button", "Editar plano").click();
    cy.get('[aria-labelledby="partner-plan-settings-title"]').within(() => {
      cy.get("#partner-plan-price").should("not.exist");
      cy.get("#partner-plan-start").clear();
      cy.get("#partner-plan-end").should("have.value", "");
      cy.contains("button", "Salvar configurações").click();
    });
    cy.wait("@clearPlan").its("request.body").should("include", { planStartDate: null, planEndDate: null });
    cy.contains("article", "Pousada pro").within(() => {
      cy.contains("dt", "Valor do plano").next("dd").should("contain.text", "29,90");
      cy.contains("dt", "Vigência do plano").next("dd").should("have.text", "Não informada");
    });
  });

  it("não oferece edição de preço no plano gratuito e permite cancelar sem salvar", () => {
    visitAdminPartners();
    let patchCalls = 0;
    cy.intercept("PATCH", partnersUrl, () => { patchCalls++; });
    cy.contains("article", "Pousada free").contains("button", "Editar plano").click();
    cy.get('[aria-labelledby="partner-plan-settings-title"]').within(() => {
      cy.get("#partner-plan-price").should("not.exist");
      cy.get("#partner-plan-start").type("2026-12-01");
      cy.contains("button", "Cancelar").click();
    });
    cy.get('[aria-labelledby="partner-plan-settings-title"]').should("not.exist");
    cy.contains("article", "Pousada free").contains("dt", "Vigência do plano").next("dd").should("have.text", "Não informada");
    cy.then(() => expect(patchCalls).to.equal(0));
  });
});
