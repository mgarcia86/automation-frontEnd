const profileUrl = "/api/partner/profile";
const mediaUrl = "/api/partner/media";
const messageUrl = "/api/partner/messages/msg-1";

const profile = {
  user_id: "user-1",
  business_name: "Pousada do Sol",
  category: "Pousada",
  page_title: "Pousada do Sol em Paraty",
  banner_url: "",
  description: "Uma pousada acolhedora para descansar depois de explorar Paraty.",
  contact_name: "Marcos Garcia",
  contact_email: "marcos@example.com",
  contact_phone: "11999999999",
  website_url: "https://pousadadosol.example",
  social_url: "https://instagram.com/pousadadosol",
  location_address: "Paraty, RJ",
  photo_urls: [],
  video_urls: [],
  public_slug: "pousada-do-sol-user-1",
  status: "approved" as const,
  admin_granted: true,
  subscription_status: "active",
  opening_hours: { Segunda: "08:00–18:00" },
  daily_rate: 350,
  house_rules: "Check-in a partir das 14h.",
};

const review = {
  id: "review-1",
  author_name: "Ana Viajante",
  content: "Lugar tranquilo e muito bem localizado.",
  rating: 5,
  approved: true,
  created_at: "2026-10-12T12:00:00.000Z",
};

const message = {
  id: "msg-1",
  sender_name: "João Viajante",
  sender_email: "joao@example.com",
  content: "Vocês têm disponibilidade para o próximo feriado?",
  status: "unread" as const,
  created_at: "2026-11-20T12:00:00.000Z",
};

const dashboard = {
  profile,
  testimonials: [review],
  messages: [message],
  average: 5,
  totalReviews: 1,
};

const galleryPhotos = [1, 2, 3].map((index) => `https://cdn.example/galeria-${index}.png`);

function visitDashboard(photos: string[] = []) {
  cy.mockLoggedInSession();
  for (const photoUrl of galleryPhotos) {
    cy.intercept("GET", photoUrl, {
      headers: { "content-type": "image/png" },
      body: Cypress.Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jYZkAAAAASUVORK5CYII=", "base64"),
    });
  }
  cy.intercept("GET", profileUrl, { body: { ...dashboard, profile: { ...profile, photo_urls: photos } } }).as("getPartnerProfile");
  cy.visit("/parceiros/minha-pagina");
  cy.wait("@getPartnerProfile");
  cy.contains("h1", "Minha página").should("be.visible");
}

function openMessages() {
  cy.contains('[role="tab"]', "Mensagens").click();
  cy.contains("h2", "Conversas que aproximam").should("be.visible");
}

describe("dashboard da página de parceiro", () => {
  it("carrega o perfil pelo GET e alterna entre personalização, avaliações e mensagens", () => {
    visitDashboard();

    cy.get('[role="tab"][aria-selected="true"]').should("contain.text", "Personalizar página");
    cy.get('input[name="pageTitle"]').should("have.value", profile.page_title);
    cy.get('textarea[name="description"]').should("have.value", profile.description);
    cy.get('input[name="businessName"]').should("have.value", profile.business_name);

    cy.contains('[role="tab"]', "Avaliações").click();
    cy.contains("h2", "O que os viajantes dizem").should("be.visible");
    cy.contains("Ana Viajante").should("be.visible");
    cy.contains(review.content).should("be.visible");
    cy.contains("5/5").should("be.visible");

    openMessages();
    cy.contains(message.sender_name).should("be.visible");
    cy.contains(message.content).should("be.visible");
    cy.contains("Não lida").should("be.visible");
  });

  it("envia os campos camelCase no PATCH e confirma o salvamento", () => {
    visitDashboard();

    const updatedProfile = {
      ...profile,
      business_name: "Pousada do Sol Boutique",
      page_title: "Pousada do Sol Boutique em Paraty",
      description: "Hospedagem charmosa, café da manhã e atendimento próximo no centro histórico.",
    };
    cy.intercept("PATCH", profileUrl, (request) => {
      request.reply({ statusCode: 200, body: { profile: updatedProfile } });
    }).as("saveProfile");

    cy.get('input[name="pageTitle"]').clear().type(updatedProfile.page_title);
    cy.get('textarea[name="description"]').clear().type(updatedProfile.description);
    cy.get('input[name="businessName"]').clear().type(updatedProfile.business_name);
    cy.contains("button", "Salvar alterações").click();

    cy.wait("@saveProfile").then(({ request }) => {
      expect(request.body).to.include({
        businessName: updatedProfile.business_name,
        pageTitle: updatedProfile.page_title,
        description: updatedProfile.description,
      });
      expect(request.body).to.have.property("bannerUrl");
      expect(request.body).to.have.property("photoUrls");
      expect(request.body).to.have.property("videoUrls");
      expect(request.body).to.not.have.property("business_name");
      expect(request.body).to.not.have.property("page_title");
    });
    cy.contains('[role="status"]', "Alterações salvas. Sua página foi atualizada.").should("be.visible");
  });

  it("mantém somente dois horários sempre visíveis, sem expandir ou retrair, e salva os grupos", () => {
    visitDashboard();
    const openingHours = { "Segunda a sexta": "08:00–18:00", "Finais de semana": "09:00–14:00" };
    cy.intercept("PATCH", profileUrl, { body: { profile: { ...profile, opening_hours: openingHours } } }).as("saveHours");

    cy.get('section[aria-label="Horários e informações para visitantes"]').within(() => {
      cy.get("summary, button, [role=button]").should("not.exist");
      cy.get('input[name^="hours-"]').should("have.length", 2).and("be.visible");
      cy.get('input[name="hours-Segunda a sexta"]').should("have.value", "Segunda: 08:00–18:00").clear().type(openingHours["Segunda a sexta"]);
      cy.get('input[name="hours-Finais de semana"]').clear().type(openingHours["Finais de semana"]);
    });
    cy.contains("dt", "Segunda a sexta").should("be.visible");
    cy.contains("dt", "Finais de semana").should("be.visible");
    cy.contains("button", "Salvar alterações").click();
    cy.wait("@saveHours").its("request.body.openingHours").should("deep.equal", openingHours);
    cy.get('input[name="hours-Finais de semana"]').should("have.value", openingHours["Finais de semana"]);
  });

  it("envia mídia pelo POST e incorpora a URL retornada à prévia", () => {
    visitDashboard();

    const bannerUrl = "https://cdn.example/pousada-do-sol-banner.jpg";
    cy.intercept("POST", mediaUrl, (request) => {
      request.reply({ statusCode: 200, body: { url: bannerUrl, kind: "image" } });
    }).as("uploadMedia");

    cy.get('input[name="banner"]').selectFile({
      contents: Cypress.Buffer.from("fake-jpeg-content"),
      fileName: "banner.jpg",
      mimeType: "image/jpeg",
    }, { force: true });

    cy.wait("@uploadMedia").its("request.body").should("exist");
    cy.get('input[name="bannerUrl"]').should("have.value", bannerUrl);
    cy.contains('[role="status"]', "Mídia adicionada à prévia").should("be.visible");
  });

  it("abre a foto escolhida no carrossel e navega por botões laterais e teclado", () => {
    visitDashboard(galleryPhotos);
    cy.get('button[aria-label="Abrir foto 2 de Pousada do Sol"]').click();
    cy.get("dialog[open]").as("photoGallery").should("be.visible");
    cy.get("@photoGallery").find('[role="status"]').should("have.text", "Foto 2 de 3");
    cy.get("@photoGallery").find('img').should("have.attr", "src", galleryPhotos[1]);
    cy.focused().should("have.attr", "aria-label", "Fechar galeria de fotos");
    cy.get("body").should("have.css", "overflow", "hidden");

    cy.get("@photoGallery").find('button[aria-label="Próxima foto"]').click();
    cy.get("@photoGallery").find('img').should("have.attr", "src", galleryPhotos[2]);
    cy.get("@photoGallery").find('button[aria-label="Próxima foto"]').click();
    cy.get("@photoGallery").find('img').should("have.attr", "src", galleryPhotos[0]);
    cy.get("@photoGallery").find('button[aria-label="Foto anterior"]').click();
    cy.get("@photoGallery").find('img').should("have.attr", "src", galleryPhotos[2]);

    cy.get("@photoGallery").trigger("keydown", { key: "ArrowLeft" });
    cy.get("@photoGallery").find('img').should("have.attr", "src", galleryPhotos[1]);
    cy.get("@photoGallery").trigger("keydown", { key: "ArrowRight" });
    cy.get("@photoGallery").find('[role="status"]').should("have.text", "Foto 3 de 3");
    cy.get("@photoGallery").trigger("keydown", { key: "Home" });
    cy.get("@photoGallery").find('img').should("have.attr", "src", galleryPhotos[0]);
    cy.get("@photoGallery").trigger("keydown", { key: "End" });
    cy.get("@photoGallery").find('img').should("have.attr", "src", galleryPhotos[2]);

    cy.get("@photoGallery").trigger("keydown", { key: "Escape" });
    cy.get("dialog[open]").should("not.exist");
    cy.focused().should("have.attr", "aria-label", "Abrir foto 2 de Pousada do Sol");
    cy.get("body").should("not.have.css", "overflow", "hidden");
    cy.location("pathname").should("eq", "/parceiros/minha-pagina");
  });

  it("adapta a galeria a uma tela pequena e permite fechar quando há apenas uma foto", () => {
    cy.viewport(390, 844);
    visitDashboard(galleryPhotos.slice(0, 1));
    cy.get('button[aria-label="Abrir foto 1 de Pousada do Sol"]').click();
    cy.get("dialog[open]").as("photoGallery").within(() => {
      cy.contains("Foto 1 de 1").should("be.visible");
      cy.get('button[aria-label="Foto anterior"], button[aria-label="Próxima foto"]').should("not.exist");
    });
    cy.get("@photoGallery").then(($dialog) => {
      const bounds = $dialog[0].getBoundingClientRect();
      expect(bounds.width).to.be.at.most(390);
      expect(bounds.height).to.be.at.most(844);
      expect($dialog[0].scrollWidth).to.be.at.most($dialog[0].clientWidth);
    });
    cy.get("@photoGallery").find('button[aria-label="Fechar galeria de fotos"]').click();
    cy.get("dialog[open]").should("not.exist");
    cy.focused().should("have.attr", "aria-label", "Abrir foto 1 de Pousada do Sol");
  });

  it("marca mensagens como lidas e arquiva pelo PATCH específico da mensagem", () => {
    visitDashboard();
    openMessages();

    cy.intercept("PATCH", messageUrl, (request) => {
      const status = (request.body as { status?: string }).status;
      request.reply({
        statusCode: 200,
        body: { message: { ...message, status } },
      });
    }).as("updateMessage");

    cy.contains("article", message.content).within(() => {
      cy.contains("button", "Marcar como lida").click();
    });
    cy.wait("@updateMessage").its("request.body").should("deep.equal", { status: "read" });
    cy.contains("article", message.content).within(() => {
      cy.contains("Lida").should("be.visible");
      cy.contains("button", "Arquivar").click();
    });
    cy.wait("@updateMessage").its("request.body").should("deep.equal", { status: "archived" });
    cy.contains("article", message.content).within(() => {
      cy.contains("Arquivada").should("be.visible");
      cy.contains("button", "Arquivar").should("not.exist");
    });
    cy.contains('[role="status"]', "Mensagem arquivada.").should("be.visible");
  });

  it("oferece login quando o GET do perfil retorna 401", () => {
    cy.mockGuestSession();
    cy.intercept("GET", profileUrl, {
      statusCode: 401,
      body: { error: "Faça login para acessar seu perfil de parceiro." },
    }).as("unauthenticatedProfile");
    cy.visit("/parceiros/minha-pagina");
    cy.wait("@unauthenticatedProfile");
    cy.contains("Minha página de parceiro").should("be.visible");
    cy.contains("Entrar na minha conta")
      .should("have.attr", "href", "/login?next=%2Fparceiros%2Fminha-pagina");
  });
});
