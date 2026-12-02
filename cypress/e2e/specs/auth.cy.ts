describe("autenticação de usuário", () => {
  beforeEach(() => {
    cy.mockLoggedInSession();
  });

  it("cadastra usuário, capitaliza o nome e redireciona para o perfil", () => {
    cy.intercept("POST", "/api/auth/register", {
      statusCode: 201,
      body: {
        user: {
          id: "user-1",
          name: "Marcos",
          email: "marcos@example.com",
          role: "user",
        },
      },
    }).as("register");

    cy.visit("/cadastro");

    cy.get('input[placeholder="Seu nome"]').type("marcos");
    cy.get('input[placeholder="Seu nome"]').should("have.value", "Marcos");
    cy.get('input[placeholder="voce@exemplo.com"]').type("marcos@example.com");
    cy.get('input[placeholder="Mínimo de 8 caracteres"]').type("senha123");
    cy.get('input[placeholder="Repita a senha"]').type("senha123");
    cy.contains("button", "Cadastrar e entrar").click();

    cy.wait("@register")
      .its("request.body")
      .should("include", { name: "Marcos", email: "marcos@example.com" });
    cy.location("pathname").should("eq", "/perfil");
    cy.contains("Marcos").should("be.visible");
  });

  it("realiza login e abre o perfil", () => {
    cy.intercept("POST", "/api/auth/login", {
      user: {
        id: "user-1",
        name: "Marcos",
        email: "marcos@example.com",
        role: "user",
      },
    }).as("login");

    cy.visit("/login");

    cy.get('input[placeholder="voce@exemplo.com"]').type("marcos@example.com");
    cy.get('input[placeholder="Mínimo de 8 caracteres"]').type("senha123");
    cy.contains("button", "Entrar").click();

    cy.wait("@login");
    cy.location("pathname").should("eq", "/perfil");
    cy.contains("Marcos").should("be.visible");
  });
});
