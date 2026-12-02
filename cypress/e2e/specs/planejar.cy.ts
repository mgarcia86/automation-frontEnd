describe("página de planejamento", () => {
  it("mantém Carro e Ônibus visíveis e mostra Moto e os outros tipos em Outros", () => {
    cy.mockGuestSession();
    cy.visit("/planejar");

    cy.get('[data-testid="vehicle-kind-select"]').within(() => {
      cy.get('[data-testid="vehicle-kind-select-option-car"]').should("be.visible");
      cy.get('[data-testid="vehicle-kind-select-option-bus"]').should("be.visible");
      cy.get('[data-testid="vehicle-kind-select-option-moto"]').should("not.exist");
      cy.get('[data-testid="vehicle-kind-select-option-van"]').should("not.exist");

      cy.get('[data-testid="vehicle-kind-select-option-other"]').click();

      cy.get('[data-testid="vehicle-kind-select-option-van"]').should("be.visible");
      cy.get('[data-testid="vehicle-kind-select-option-motorhome"]').should("be.visible");
      cy.get('[data-testid="vehicle-kind-select-option-truck"]').should("be.visible");
      cy.get('[data-testid="vehicle-kind-select-option-moto"]').should("be.visible");
    });
  });

  it("abre pelo CTA do cabeçalho e exibe a calculadora completa", () => {
    cy.mockGuestSession();

    cy.visit("/");
    cy.get('a[href="/planejar"]').first().click();
    cy.location("pathname").should("eq", "/planejar");
    cy.contains("h1", "Calculadora de Viagem de Carro").should("be.visible");
    cy.get('input[placeholder="Digite sua cidade ou endereço"]').should("be.visible");
    cy.get('section[aria-label="Mapa da rota"]').should("be.visible");
    cy.get('section[aria-label="Mapa da rota"] > div > div').should(($map) => {
      expect($map[0].getBoundingClientRect().height).to.be.greaterThan(0);
    });
    cy.get('section[aria-label="Mapa da rota"]').should(($map) => {
      expect($map[0].getBoundingClientRect().top).to.be.lessThan(Cypress.config("viewportHeight"));
    });
  });

  it("preenche a origem quando a pessoa seleciona a geolocalização", () => {
    cy.mockGuestSession();

    cy.visit("/planejar", {
      onBeforeLoad(win) {
        cy.stub(win.navigator.geolocation, "getCurrentPosition").callsFake((success) => {
          success({
            coords: {
              latitude: -23.55052,
              longitude: -46.633308,
              accuracy: 10,
              altitude: null,
              altitudeAccuracy: null,
              heading: null,
              speed: null,
            },
            timestamp: Date.now(),
          } as GeolocationPosition);
        });
      },
    });

    cy.get("#full-route-origin").should("be.visible").clear().type("Origem anterior");
    cy.get("#use-current-location-origin").check();
    cy.get("#use-current-location-origin").should("be.checked");
    cy.get("#full-route-origin", { timeout: 10000 }).should(($origin) => {
      expect($origin.val()).not.to.equal("");
      expect($origin.val()).not.to.equal("Origem anterior");
    });
  });
});
