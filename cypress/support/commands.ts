const user = {
  id: "user-1",
  name: "Marcos",
  email: "marcos@example.com",
  role: "user",
};

const profile = {
  user,
  preferences: {
    home_origin: "São Paulo, SP",
    favorite_destination: "Rio de Janeiro, RJ",
    default_vehicle_type: "Carro",
    default_axles: 2,
    default_fuel_price: 5.79,
    default_consumption: 12,
    avoid_tolls: false,
    short_route: true,
    has_trailer: false,
    trailer_type: "Nenhum",
    preferred_accommodation: "Hotel",
  },
};

const savedRoute = {
  id: "route-1",
  title: "Viagem para o Rio",
  origin: "São Paulo, SP",
  destination: "Rio de Janeiro, RJ",
  vehicle_type: "Carro",
  axles: 2,
  fuel_price: 5.79,
  consumption: 12,
  avoid_tolls: false,
  short_route: true,
  trailer_type: "Nenhum",
  accommodation_type: "Hotel",
  notes: "Sair cedo",
  created_at: "2026-05-11T00:00:00.000Z",
};

Cypress.Commands.add("mockGuestSession", () => {
  cy.intercept("GET", "/api/auth/session", {
    authenticated: false,
    user: null,
  }).as("getGuestSession");

  cy.intercept("GET", "/api/user/profile", {
    statusCode: 401,
    body: { error: "Não autorizado." },
  }).as("getGuestProfile");
});

Cypress.Commands.add("mockLoggedInSession", (overrides = {}) => {
  const route = { ...savedRoute, ...overrides };

  cy.intercept("GET", "/api/auth/session", {
    authenticated: true,
    user,
  }).as("getSession");

  cy.intercept("GET", "/api/user/profile", profile).as("getProfile");

  cy.intercept("GET", "/api/user/routes", {
    routes: [route],
    routesReady: true,
  }).as("getRoutes");

  cy.intercept("GET", "/api/user/routes/route-1", {
    route,
  }).as("getRoute");
});

declare global {
  namespace Cypress {
    interface Chainable {
      mockGuestSession(): Chainable<void>;
      mockLoggedInSession(overrides?: Partial<typeof savedRoute>): Chainable<void>;
    }
  }
}

export {};
