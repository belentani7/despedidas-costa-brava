/* ==========================================================================
   Configuración de integración — Despedidas Costa Brava
   Los identificadores del motor de reservas los facilita el operador
   (FareHarbor). Mientras estén vacíos la web funciona igual: los botones
   "Reservar" llevan a WhatsApp con el mensaje ya redactado.
   ========================================================================== */

export const SITE_CONFIG = {
  fareharbor: {
    // Parte /embeds/book/<companyId>/ del panel de FareHarbor.
    companyId: '',
    // Flujo concreto si el operador usa uno para este sitio.
    flowId: '',
    // Un identificador por pack; coinciden con los id de src/locales/*.json.
    items: {
      'party-11': '',
      'party-25': '',
      'catamaran-party': '',
      'full-weekend': '',
      banana: '',
      flyfish: '',
      slyder: '',
      parasailing: '',
    },
    scriptUrl: 'https://fareharbor.com/embeds/api/v1/?autolightframe=yes',
  },

  whatsapp: {
    phone: '34657852904',
    message: {
      es: 'Hola, quiero información y disponibilidad para una despedida en barco.',
      ca: 'Hola, vull informació i disponibilitat per a un comiat en vaixell.',
      en: 'Hello, I would like information and availability for a boat party.',
      de: 'Hallo, ich möchte Informationen und Verfügbarkeit für eine Bootsparty.',
    },
  },
};
