describe("perfil, preferências e rotas salvas", () => {
  beforeEach(() => {
    cy.mockLoggedInSession();
  });

  it("mantém Carro e Ônibus visíveis e mostra Moto e os outros tipos em Outros", () => {
    cy.visit("/perfil");

    cy.get('[data-testid="profile-vehicle-kind-select"]').within(() => {
      cy.get('[data-testid="profile-vehicle-kind-select-option-car"]').should("be.visible");
      cy.get('[data-testid="profile-vehicle-kind-select-option-bus"]').should("be.visible");
      cy.get('[data-testid="profile-vehicle-kind-select-option-moto"]').should("not.exist");
      cy.get('[data-testid="profile-vehicle-kind-select-option-van"]').should("not.exist");

      cy.get('[data-testid="profile-vehicle-kind-select-option-other"]').click();

      cy.get('[data-testid="profile-vehicle-kind-select-option-van"]').should("be.visible");
      cy.get('[data-testid="profile-vehicle-kind-select-option-motorhome"]').should("be.visible");
      cy.get('[data-testid="profile-vehicle-kind-select-option-truck"]').should("be.visible");
      cy.get('[data-testid="profile-vehicle-kind-select-option-moto"]').should("be.visible");
    });
  });

  it("mostra preferências, salvar rota e rotas salvas nessa ordem", () => {
    cy.visit("/perfil");

    cy.contains("h2", "Preferências").should("be.visible");
    cy.contains("h2", "Salvar rota").should("be.visible");
    cy.contains("h2", "Rotas salvas").should("be.visible");

    cy.contains("h2", "Preferências").then(($preferences) => {
      cy.contains("h2", "Salvar rota").then(($saveRoute) => {
        cy.contains("h2", "Rotas salvas").then(($savedRoutes) => {
          expect($preferences[0].getBoundingClientRect().top).to.be.lessThan(
            $saveRoute[0].getBoundingClientRect().top,
          );
          expect($saveRoute[0].getBoundingClientRect().top).to.be.lessThan(
            $savedRoutes[0].getBoundingClientRect().top,
          );
        });
      });
    });
  });

  it("atualiza preferências capitalizando o nome", () => {
    cy.intercept("PATCH", "/api/user/profile", {
      user: {
        id: "user-1",
        name: "Marco",
        email: "marcos@example.com",
        role: "user",
      },
    }).as("updateProfile");

    cy.visit("/perfil");

    cy.contains("label", "Nome").find("input").clear().type("marco");
    cy.contains("label", "Nome").find("input").should("have.value", "Marco");
    cy.contains("form", "Preferências").contains("button", "Salvar").click();

    cy.wait("@updateProfile").its("request.body.name").should("eq", "Marco");
    cy.contains("Preferências salvas com sucesso.").should("be.visible");
  });

  it("salva, edita, carrega e exclui uma rota", () => {
    cy.intercept("POST", "/api/user/routes", {
      statusCode: 201,
      body: {
        route: {
          id: "route-2",
          title: "Praia no fim de semana",
          origin: "São Paulo, SP",
          destination: "Ubatuba, SP",
          vehicle_type: "Carro",
          axles: 2,
          fuel_price: 5.79,
          consumption: 12,
          avoid_tolls: false,
          short_route: true,
          trailer_type: "Nenhum",
          accommodation_type: "Hotel",
          notes: "Levar cooler",
          created_at: "2026-05-11T00:00:00.000Z",
        },
      },
    }).as("createRoute");

    cy.intercept("PATCH", "/api/user/routes/route-1", {
      route: {
        id: "route-1",
        title: "Rio editado",
        origin: "São Paulo, SP",
        destination: "Niterói, RJ",
        vehicle_type: "Carro",
        axles: 2,
        fuel_price: 5.79,
        consumption: 12,
        avoid_tolls: false,
        short_route: true,
        trailer_type: "Nenhum",
        accommodation_type: "Hotel",
        notes: "Voltar domingo",
        created_at: "2026-05-11T00:00:00.000Z",
      },
    }).as("updateRoute");

    cy.intercept("DELETE", "/api/user/routes/route-1", { ok: true }).as("deleteRoute");

    cy.visit("/perfil");

    cy.contains("form", "Salvar rota").within(() => {
      cy.get("input").eq(0).type("Praia no fim de semana");
      cy.get("input").eq(1).type("São Paulo, SP");
      cy.get("input").eq(2).type("Ubatuba, SP");
      cy.get("textarea").type("Levar cooler");
      cy.contains("button", "Salvar rota").click();
    });

    cy.wait("@createRoute").its("request.body").should("include", {
      title: "Praia no fim de semana",
      destination: "Ubatuba, SP",
    });
    cy.contains("Praia no fim de semana").should("be.visible");

    cy.contains("article", "Viagem para o Rio").within(() => {
      cy.contains("a", "Carregar em Planejar viagem").should(
        "have.attr",
        "href",
        "/planejar?savedRoute=route-1#calculadora",
      );
      cy.contains("button", "Editar").click();
    });

    cy.contains("button", "Salvar alterações").closest("article").within(() => {
      cy.get('input[placeholder="Título da rota"]').clear().type("Rio editado");
      cy.get('input[placeholder="Destino"]').clear().type("Niterói, RJ");
      cy.contains("button", "Salvar alterações").click();
    });

    cy.wait("@updateRoute").its("request.body").should("include", {
      title: "Rio editado",
      destination: "Niterói, RJ",
    });
    cy.contains("Rio editado").should("be.visible");

    cy.contains("article", "Rio editado").within(() => {
      cy.contains("button", "Excluir").click();
    });

    cy.wait("@deleteRoute");
    cy.contains("Rota removida com sucesso.").should("be.visible");
    cy.contains("Rio editado").should("not.exist");
  });
});
