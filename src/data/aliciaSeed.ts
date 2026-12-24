import type {
  BarTable,
  Category,
  FloorplanConfig,
  PrinterConfig,
  Product,
  ProductExtra,
  ProductVariant,
  VenueConfig,
} from '../types/tpv';

export const STUDIO_IMAGES = {
  cafes: './src/assets/images/cat_cafes_infusiones_1798130800449.jpg',
  bolleria: './src/assets/images/cat_bolleria_dulces_1798130798437.jpg',
  agua: './src/assets/images/photo_agua_refrescos_1798132398401.jpg',
  cola: './src/assets/images/photo_refresco_cola_1798132417800.jpg',
  zumos: './src/assets/images/photo_zumos_smoothies_1798132400468.jpg',
  cerveza: './src/assets/images/photo_cerveza_cana_1798132418979.jpg',
  copas: './src/assets/images/cat_cervezas_copas_1798130801355.jpg',
  desayunos: './src/assets/images/photo_desayuno_mollete_1798132415304.jpg',
  tostas: './src/assets/images/photo_tosta_aguacate_1798132400053.jpg',
  huevos: './src/assets/images/photo_tortilla_huevos_1798132416224.jpg',
  bocadillos: './src/assets/images/photo_serranito_bocadillo_1798132397922.jpg',
  sandwiches: './src/assets/images/photo_sandwich_club_1798132416322.jpg',
  burgers: './src/assets/images/photo_hamburguesa_gourmet_1798132397163.jpg',
  ensaladas: './src/assets/images/photo_ensalada_fresca_1798132399043.jpg',
  picar: './src/assets/images/photo_para_picar_1798132417499.jpg',
};

export const LEGACY_COMBINED_IMAGES = [
  'cat_bocadillos_burgers_1798130799962.jpg',
  'cat_desayunos_tostas_1798130798866.jpg',
  'cat_zumos_refrescos_1798130801890.jpg',
];

export const STUDIO_IMAGE_OPTIONS = [
  { id: 'cafes', label: 'Cafés e infusiones', url: STUDIO_IMAGES.cafes },
  { id: 'bolleria', label: 'Bollería y dulces', url: STUDIO_IMAGES.bolleria },
  { id: 'agua', label: 'Agua mineral', url: STUDIO_IMAGES.agua },
  { id: 'cola', label: 'Refrescos / Cola', url: STUDIO_IMAGES.cola },
  { id: 'zumos', label: 'Zumos y smoothies', url: STUDIO_IMAGES.zumos },
  { id: 'cerveza', label: 'Cerveza caña', url: STUDIO_IMAGES.cerveza },
  { id: 'copas', label: 'Vinos y copas', url: STUDIO_IMAGES.copas },
  { id: 'desayunos', label: 'Mollete y desayuno', url: STUDIO_IMAGES.desayunos },
  { id: 'tostas', label: 'Tosta aguacate', url: STUDIO_IMAGES.tostas },
  { id: 'huevos', label: 'Tortilla y huevos', url: STUDIO_IMAGES.huevos },
  { id: 'bocadillos', label: 'Serranito / Bocadillo', url: STUDIO_IMAGES.bocadillos },
  { id: 'sandwiches', label: 'Sandwich club', url: STUDIO_IMAGES.sandwiches },
  { id: 'burgers', label: 'Hamburguesa', url: STUDIO_IMAGES.burgers },
  { id: 'ensaladas', label: 'Ensalada fresca', url: STUDIO_IMAGES.ensaladas },
  { id: 'picar', label: 'Croquetas / Picar', url: STUDIO_IMAGES.picar },
];

export const DEFAULT_VENUE_CONFIG: Omit<VenueConfig, 'updatedAt'> = {
  businessName: 'Alicia Coffeeshop',
  subtitle: 'Cafetería & Brunch · Since 2004',
  address: 'San Pedro Alcántara, Marbella',
  phone: '',
  cif: '',
  email: 'rafa.delcastillo74@gmail.com',
  wifiName: 'Alicia_Clientes',
  wifiPass: '',
  defaultTaxRate: 10,
  currency: '€',
  initialized: true,
};

export const DEFAULT_PRINTER_CONFIG: Omit<PrinterConfig, 'updatedAt'> = {
  connectionMode: 'browser',
  paperWidth: '80mm',
  fontSize: 'md',
  lineSpacing: 1.35,
  showLogo: true,
  logoText: 'ALICIA COFFEESHOP',
  headerLines: [
    'CAFETERÍA & BRUNCH · SINCE 2004',
    'San Pedro Alcántara · Marbella',
    'Lunes a Domingo · 08:30 a 22:30',
  ],
  footerLines: [
    'Precios con IVA incluido',
    '¡Gracias por su visita!',
    '@aliciacoffeeshop',
  ],
  showTable: true,
  showWaiter: true,
  showDate: true,
  showTicketNumber: true,
  showTaxBreakdown: true,
  showCif: true,
  showWifi: true,
  showQr: false,
  qrUrl: 'https://instagram.com/aliciacoffeeshop',
  qrLabel: 'Síguenos en Instagram',
  autoCut: true,
  openCashDrawer: true,
  copies: 1,
  kitchenHeader: 'COMANDA',
  customNote: '',
};

export const DEFAULT_FLOORPLAN_CONFIG: Omit<FloorplanConfig, 'updatedAt'> = {
  canvasWidth: 1120,
  canvasHeight: 720,
  showGrid: true,
  gridSize: 20,
  elements: [
    // Main rectangular bar interior background frame
    { id: 'el_wall_top', type: 'wall', label: '', x: 40, y: 40, width: 720, height: 14, rotation: 0 },
    { id: 'el_wall_left', type: 'wall', label: '', x: 40, y: 40, width: 14, height: 380, rotation: 0 },
    { id: 'el_wall_bottom', type: 'wall', label: '', x: 40, y: 406, width: 720, height: 14, rotation: 0 },
    { id: 'el_bar_counter', type: 'bar', label: 'BARRA PRINCIPAL', x: 70, y: 66, width: 470, height: 64, rotation: 0 },
    { id: 'el_kitchen_door', type: 'door', label: 'Cocina / Almacén', x: 560, y: 54, width: 150, height: 42, rotation: 0 },
    { id: 'el_corner_door', type: 'door', label: 'Salida a calle', x: 744, y: 120, width: 32, height: 130, rotation: 0 },
    { id: 'el_street_right', type: 'street', label: 'ESQUINA A LA CALLE', x: 800, y: 40, width: 280, height: 240, rotation: 0 },
    { id: 'el_terrace_zone', type: 'zone_label', label: 'TERRAZA DERECHA (MESAS DE 4)', x: 640, y: 446, width: 440, height: 240, rotation: 0 },
    { id: 'el_zone_main', type: 'zone_label', label: 'SALÓN RECTANGULAR', x: 70, y: 162, width: 580, height: 224, rotation: 0 },
    { id: 'el_plant_1', type: 'plant', label: '', x: 66, y: 360, width: 32, height: 32, rotation: 0 },
    { id: 'el_plant_2', type: 'plant', label: '', x: 1036, y: 642, width: 32, height: 32, rotation: 0 },
  ],
};

function makeTable(
  id: string,
  label: string,
  zone: BarTable['zone'],
  shape: BarTable['shape'],
  seats: number,
  x: number,
  y: number,
  width: number,
  height: number
): Omit<BarTable, 'updatedAt'> {
  return {
    id,
    label,
    zone,
    shape,
    seats,
    x,
    y,
    width,
    height,
    rotation: 0,
    status: 'free',
    currentOrderId: '',
    currentTotal: 0,
    currentItemCount: 0,
    currentGuests: 0,
    waiterName: '',
    openedAt: '',
  };
}

export const DEFAULT_TABLES: Array<Omit<BarTable, 'updatedAt'>> = [
  // Barra quick tabs (3 taburetes)
  makeTable('barra_1', 'B1', 'barra', 'bar_stool', 1, 140, 140, 56, 46),
  makeTable('barra_2', 'B2', 'barra', 'bar_stool', 1, 260, 140, 56, 46),
  makeTable('barra_3', 'B3', 'barra', 'bar_stool', 1, 380, 140, 56, 46),

  // Salón rectangular de frente (6 mesas)
  makeTable('mesa_1', 'M1', 'principal', 'square', 2, 110, 224, 78, 72),
  makeTable('mesa_2', 'M2', 'principal', 'square', 2, 230, 224, 78, 72),
  makeTable('mesa_3', 'M3', 'principal', 'rect', 4, 354, 220, 108, 76),
  makeTable('mesa_4', 'M4', 'principal', 'rect', 4, 502, 220, 108, 76),
  makeTable('mesa_5', 'M5', 'principal', 'square', 2, 180, 318, 78, 72),
  makeTable('mesa_6', 'M6', 'principal', 'rect', 4, 354, 316, 108, 72),

  // Esquina derecha saliendo a la calle (5 mesitas redondas pequeñas)
  makeTable('esquina_1', 'R1', 'esquina', 'round', 2, 824, 76, 66, 66),
  makeTable('esquina_2', 'R2', 'esquina', 'round', 2, 922, 76, 66, 66),
  makeTable('esquina_3', 'R3', 'esquina', 'round', 2, 1004, 150, 66, 66),
  makeTable('esquina_4', 'R4', 'esquina', 'round', 2, 836, 186, 66, 66),
  makeTable('esquina_5', 'R5', 'esquina', 'round', 2, 922, 286, 66, 66),

  // Doblando hacia la derecha abajo: 6 mesas de 4 personas
  makeTable('terraza_1', 'T1', 'terraza', 'rect', 4, 670, 488, 108, 76),
  makeTable('terraza_2', 'T2', 'terraza', 'rect', 4, 808, 488, 108, 76),
  makeTable('terraza_3', 'T3', 'terraza', 'rect', 4, 946, 488, 108, 76),
  makeTable('terraza_4', 'T4', 'terraza', 'rect', 4, 670, 588, 108, 76),
  makeTable('terraza_5', 'T5', 'terraza', 'rect', 4, 808, 588, 108, 76),
  makeTable('terraza_6', 'T6', 'terraza', 'rect', 4, 946, 588, 108, 76),
];

export const DEFAULT_CATEGORIES: Array<Omit<Category, 'updatedAt'>> = [
  { id: 'cat_cafes', name: 'Cafés', order: 1, color: '#6B4423', imageUrl: STUDIO_IMAGES.cafes, active: true },
  { id: 'cat_refrescos', name: 'Aguas & Refrescos', order: 2, color: '#1E6B7B', imageUrl: STUDIO_IMAGES.agua, active: true },
  { id: 'cat_cervezas', name: 'Cervezas & Vinos', order: 3, color: '#9A6B16', imageUrl: STUDIO_IMAGES.cerveza, active: true },
  { id: 'cat_bolleria', name: 'Bollería', order: 4, color: '#9C5C34', imageUrl: STUDIO_IMAGES.bolleria, active: true },
  { id: 'cat_desayunos', name: 'Desayunos', order: 5, color: '#4B6B4F', imageUrl: STUDIO_IMAGES.desayunos, active: true },
  { id: 'cat_tostas', name: 'Tostas', order: 6, color: '#5A7247', imageUrl: STUDIO_IMAGES.tostas, active: true },
  { id: 'cat_tortillas', name: 'Tortillas o Huevos', order: 7, color: '#A36A1F', imageUrl: STUDIO_IMAGES.huevos, active: true },
  { id: 'cat_bocadillos', name: 'Bocadillos', order: 8, color: '#7D4A32', imageUrl: STUDIO_IMAGES.bocadillos, active: true },
  { id: 'cat_sandwiches', name: 'Sandwiches', order: 9, color: '#7C6245', imageUrl: STUDIO_IMAGES.sandwiches, active: true },
  { id: 'cat_burgers', name: 'Hamburguesas', order: 10, color: '#8C2D2D', imageUrl: STUDIO_IMAGES.burgers, active: true },
  { id: 'cat_ensaladas', name: 'Ensaladas', order: 11, color: '#2F6F4E', imageUrl: STUDIO_IMAGES.ensaladas, active: true },
  { id: 'cat_picar', name: 'Para Picar', order: 12, color: '#8D5B2A', imageUrl: STUDIO_IMAGES.picar, active: true },
  { id: 'cat_infusiones', name: 'Infusiones & Tés', order: 13, color: '#3F6A58', imageUrl: STUDIO_IMAGES.cafes, active: true },
  { id: 'cat_zumos', name: 'Zumos & Smoothies', order: 14, color: '#C25A2A', imageUrl: STUDIO_IMAGES.zumos, active: true },
  { id: 'cat_copas', name: 'Aperitivos & Copas', order: 15, color: '#6E2A3A', imageUrl: STUDIO_IMAGES.copas, active: true },
];

const COFFEE_EXTRAS: ProductExtra[] = [
  { label: 'Extra hielo', price: 0.3 },
  { label: 'Leche soja', price: 0.4 },
  { label: 'Leche avena', price: 0.4 },
  { label: 'Sin lactosa', price: 0.4 },
];

const BREAD_EXTRAS: ProductExtra[] = [{ label: 'Pan de semillas', price: 0.3 }];

const BOCADILLO_EXTRAS: ProductExtra[] = [
  { label: 'Condimento extra', price: 0.5 },
  { label: 'Con patatas', price: 2.5 },
];

function breadVariants(pitufo: number, mollete: number, baguette: number): ProductVariant[] {
  return [
    { label: 'Pitufo', price: pitufo },
    { label: 'Mollete', price: mollete },
    { label: 'Baguette', price: baguette },
  ];
}

function p(
  id: string,
  categoryId: string,
  name: string,
  price: number,
  description: string,
  imageUrl: string,
  station: 'barra' | 'cocina',
  order: number,
  variants: ProductVariant[] = [],
  extras: ProductExtra[] = []
): Omit<Product, 'updatedAt'> {
  return {
    id,
    categoryId,
    name,
    description,
    price,
    variants,
    extras,
    imageUrl,
    station,
    active: true,
    taxRate: 10,
    order,
  };
}

export const DEFAULT_PRODUCTS: Array<Omit<Product, 'updatedAt'>> = [
  // CAFÉS
  p('caf_espresso', 'cat_cafes', 'Espresso / Café Solo', 1.7, 'Espresso / Black Coffee', STUDIO_IMAGES.cafes, 'barra', 1, [], COFFEE_EXTRAS),
  p('caf_cortado', 'cat_cafes', 'Café Cortado', 1.7, 'Espresso con un toque de leche', STUDIO_IMAGES.cafes, 'barra', 2, [], COFFEE_EXTRAS),
  p('caf_con_leche', 'cat_cafes', 'Café con Leche', 1.9, 'Double espresso con leche vaporizada', STUDIO_IMAGES.cafes, 'barra', 3, [], COFFEE_EXTRAS),
  p('caf_flat_white', 'cat_cafes', 'Flat White', 2.2, 'Doble shot con microespuma', STUDIO_IMAGES.cafes, 'barra', 4, [], COFFEE_EXTRAS),
  p('caf_capuchino', 'cat_cafes', 'Capuchino', 2.5, 'Espresso, leche vaporizada y espuma', STUDIO_IMAGES.cafes, 'barra', 5, [], COFFEE_EXTRAS),
  p('caf_vienes', 'cat_cafes', 'Café Vienés', 4.0, 'Café con nata y Baileys', STUDIO_IMAGES.cafes, 'barra', 6, [], COFFEE_EXTRAS),
  p('caf_bombon', 'cat_cafes', 'Café Bombón', 2.0, 'Espresso con leche condensada', STUDIO_IMAGES.cafes, 'barra', 7, [], COFFEE_EXTRAS),
  p('caf_carajillo', 'cat_cafes', 'Carajillo', 2.5, 'Café con licor', STUDIO_IMAGES.cafes, 'barra', 8, [], COFFEE_EXTRAS),
  p('caf_irlandes', 'cat_cafes', 'Café Irlandés', 5.0, 'Irish Coffee con whisky y nata', STUDIO_IMAGES.cafes, 'barra', 9, [], COFFEE_EXTRAS),

  // AGUAS & REFRESCOS (separando agua de refrescos y de zumos)
  p('ref_agua', 'cat_refrescos', 'Agua Mineral (50 cl)', 1.5, 'Still Mineral Water', STUDIO_IMAGES.agua, 'barra', 1),
  p('ref_agua_gas', 'cat_refrescos', 'Agua con Gas', 1.8, 'Sparkling Mineral Water', STUDIO_IMAGES.agua, 'barra', 2),
  p('ref_cocacola', 'cat_refrescos', 'Coca-Cola', 1.9, 'Normal 20 cl / Grande 35 cl', STUDIO_IMAGES.cola, 'barra', 3, [
    { label: 'Normal (20 cl)', price: 1.9 },
    { label: 'Grande (35 cl)', price: 2.8 },
  ]),
  p('ref_cocacola_zero', 'cat_refrescos', 'Coca-Cola Zero', 1.9, 'Normal 20 cl / Grande 35 cl', STUDIO_IMAGES.cola, 'barra', 4, [
    { label: 'Normal (20 cl)', price: 1.9 },
    { label: 'Grande (35 cl)', price: 2.8 },
  ]),
  p('ref_fanta_naranja', 'cat_refrescos', 'Fanta Naranja', 1.9, 'Normal 20 cl / Grande 35 cl', STUDIO_IMAGES.cola, 'barra', 5, [
    { label: 'Normal (20 cl)', price: 1.9 },
    { label: 'Grande (35 cl)', price: 2.8 },
  ]),
  p('ref_fanta_limon', 'cat_refrescos', 'Fanta Limón', 1.9, 'Normal 20 cl / Grande 35 cl', STUDIO_IMAGES.cola, 'barra', 6, [
    { label: 'Normal (20 cl)', price: 1.9 },
    { label: 'Grande (35 cl)', price: 2.8 },
  ]),
  p('ref_refresco_normal', 'cat_refrescos', 'Refresco Normal (20 cl)', 1.9, 'Aquarius, Nestea, Sprite, Tónica', STUDIO_IMAGES.cola, 'barra', 7),
  p('ref_refresco_grande', 'cat_refrescos', 'Refresco Grande (35 cl)', 2.8, 'Large Soft Drink', STUDIO_IMAGES.cola, 'barra', 8),
  p('ref_zumo_botella', 'cat_refrescos', 'Zumo en Botella', 1.8, 'Piña, manzana, melocotón o uva', STUDIO_IMAGES.zumos, 'barra', 9, [
    { label: 'Piña', price: 1.8 },
    { label: 'Manzana', price: 1.8 },
    { label: 'Melocotón', price: 1.8 },
    { label: 'Uva', price: 1.8 },
  ]),
  p('ref_redbull', 'cat_refrescos', 'Red Bull Energy Drink', 2.5, 'Bebida energética fría', STUDIO_IMAGES.cola, 'barra', 10),

  // CERVEZAS & VINOS (cervezas con foto de caña, vinos/sangría con copa)
  p('cer_cana', 'cat_cervezas', 'Caña Cerveza Barril (22 cl)', 1.9, 'Small Draft Beer', STUDIO_IMAGES.cerveza, 'barra', 1),
  p('cer_doble', 'cat_cervezas', 'Cerveza Doble Barril (33 cl)', 2.7, 'Large Draft Beer', STUDIO_IMAGES.cerveza, 'barra', 2),
  p('cer_pinta', 'cat_cervezas', 'Pinta Cerveza Barril (50 cl)', 3.8, 'Draft Beer Pint', STUDIO_IMAGES.cerveza, 'barra', 3),
  p('cer_sin_alcohol', 'cat_cervezas', 'Cerveza Sin Alcohol (33 cl)', 2.5, 'Non-Alcoholic Beer', STUDIO_IMAGES.cerveza, 'barra', 4),
  p('vin_dulce', 'cat_cervezas', 'Vino Dulce / Manzanilla', 1.6, 'Sweet Wine / Manzanilla Sherry', STUDIO_IMAGES.copas, 'barra', 5),
  p('vin_tinto_verano', 'cat_cervezas', 'Tinto de Verano', 3.5, 'Vino tinto con limón', STUDIO_IMAGES.copas, 'barra', 6),
  p('vin_sangria', 'cat_cervezas', 'Copa de Sangría', 6.5, 'Glass of Fruit Sangria', STUDIO_IMAGES.copas, 'barra', 7),
  p('vin_copa_joven', 'cat_cervezas', 'Copa Vino Joven', 3.5, 'Tinto / Blanco / Rosado', STUDIO_IMAGES.copas, 'barra', 8, [
    { label: 'Tinto', price: 3.5 },
    { label: 'Blanco', price: 3.5 },
    { label: 'Rosado', price: 3.5 },
  ]),
  p('vin_copa_crianza', 'cat_cervezas', 'Copa Vino Crianza D.O.', 3.8, 'Glass of Crianza Red Wine D.O.', STUDIO_IMAGES.copas, 'barra', 9),
  p('vin_botella_joven', 'cat_cervezas', 'Botella Vino Joven (75 cl)', 15.0, 'Bottle of Young Wine', STUDIO_IMAGES.copas, 'barra', 10),
  p('vin_botella_crianza', 'cat_cervezas', 'Botella Vino Crianza D.O.', 18.0, 'Bottle of Crianza Wine 75 cl', STUDIO_IMAGES.copas, 'barra', 11),

  // INFUSIONES & TÉS
  p('inf_rooibos', 'cat_infusiones', 'Té Rooibos Mango / Manzana', 1.9, 'Mango & Apple Rooibos Tea', STUDIO_IMAGES.cafes, 'barra', 1),
  p('inf_frutos_rojos', 'cat_infusiones', 'Té Frutos Rojos', 1.9, 'Red Berries Tea', STUDIO_IMAGES.cafes, 'barra', 2),
  p('inf_jengibre', 'cat_infusiones', 'Té Jengibre y Lima', 1.9, 'Ginger & Lime Tea', STUDIO_IMAGES.cafes, 'barra', 3),
  p('inf_menta', 'cat_infusiones', 'Té Menta / Hierbabuena', 1.9, 'Mint Green Tea', STUDIO_IMAGES.cafes, 'barra', 4),
  p('inf_poleo', 'cat_infusiones', 'Poleo Menta', 1.7, 'Pennyroyal Mint', STUDIO_IMAGES.cafes, 'barra', 5),
  p('inf_manzanilla', 'cat_infusiones', 'Manzanilla', 1.7, 'Chamomile', STUDIO_IMAGES.cafes, 'barra', 6),
  p('inf_te_negro', 'cat_infusiones', 'Té Negro', 1.7, 'Black Tea', STUDIO_IMAGES.cafes, 'barra', 7),
  p('inf_te_rojo', 'cat_infusiones', 'Té Rojo', 1.7, 'Red Tea (Pu-Erh)', STUDIO_IMAGES.cafes, 'barra', 8),
  p('inf_te_verde', 'cat_infusiones', 'Té Verde', 1.7, 'Green Tea', STUDIO_IMAGES.cafes, 'barra', 9),
  p('inf_tila', 'cat_infusiones', 'Tila', 1.7, 'Linden Blossom Tea', STUDIO_IMAGES.cafes, 'barra', 10),

  // ZUMOS & SMOOTHIES
  p('zum_naranja', 'cat_zumos', 'Zumo de Naranja Natural', 3.8, '100% recién exprimido', STUDIO_IMAGES.zumos, 'barra', 1),
  p('zum_vitality', 'cat_zumos', 'Zumo Vitality', 6.0, 'Naranja, zanahoria, limón, jengibre y manzana', STUDIO_IMAGES.zumos, 'barra', 2),
  p('zum_detox', 'cat_zumos', 'Green Detox', 6.0, 'Espinaca, pepino, manzana verde, apio, jengibre y limón', STUDIO_IMAGES.zumos, 'barra', 3),
  p('zum_bosque', 'cat_zumos', 'Smoothie Frutos del Bosque', 6.0, 'Fresas, frambuesas, moras y arándanos', STUDIO_IMAGES.zumos, 'barra', 4),

  // BOLLERÍA
  p('bol_croissant', 'cat_bolleria', 'Croissant', 2.3, 'French Butter Croissant', STUDIO_IMAGES.bolleria, 'barra', 1),
  p('bol_croissant_mant', 'cat_bolleria', 'Croissant Mantequilla y Mermelada', 2.8, 'Croissant with butter & jam', STUDIO_IMAGES.bolleria, 'barra', 2),
  p('bol_croissant_pistacho', 'cat_bolleria', 'Croissant Pistacho', 2.8, 'Pistachio Cream Croissant', STUDIO_IMAGES.bolleria, 'barra', 3),
  p('bol_croissant_nocilla', 'cat_bolleria', 'Croissant Nocilla', 2.8, 'Chocolate Cream Croissant', STUDIO_IMAGES.bolleria, 'barra', 4),
  p('bol_croissant_mixto', 'cat_bolleria', 'Croissant Mixto', 3.5, 'Jamón york y queso fundido', STUDIO_IMAGES.bolleria, 'cocina', 5),
  p('bol_croissant_tortilla', 'cat_bolleria', 'Croissant Tortilla y Tomate', 4.0, 'Tortilla francesa y tomate', STUDIO_IMAGES.bolleria, 'cocina', 6),
  p('bol_croissant_salmon', 'cat_bolleria', 'Croissant Salmón y Aguacate', 5.0, 'Salmón ahumado, queso crema y aguacate', STUDIO_IMAGES.bolleria, 'cocina', 7),
  p('bol_donut', 'cat_bolleria', 'Donut', 1.5, 'Classic Glazed Donut', STUDIO_IMAGES.bolleria, 'barra', 8),
  p('bol_tartaleta', 'cat_bolleria', 'Tartaletas', 3.3, 'Manzana caramelizada, coco o frutos rojos', STUDIO_IMAGES.bolleria, 'barra', 9, [
    { label: 'Manzana', price: 3.3 },
    { label: 'Coco', price: 3.3 },
    { label: 'Frutos rojos', price: 3.3 },
  ]),
  p('bol_napolitana', 'cat_bolleria', 'Napolitana de Chocolate', 1.8, 'Pain au Chocolat', STUDIO_IMAGES.bolleria, 'barra', 10),

  // DESAYUNOS
  p('des_aceite_tomate', 'cat_desayunos', 'Aceite y Tomate', 1.8, 'Pitufo / Mollete / Baguette', STUDIO_IMAGES.desayunos, 'cocina', 1, breadVariants(1.8, 2.3, 2.5), BREAD_EXTRAS),
  p('des_mantequilla', 'cat_desayunos', 'Mantequilla y Mermelada / Paté', 2.0, 'Pitufo / Mollete / Baguette', STUDIO_IMAGES.desayunos, 'cocina', 2, breadVariants(2.0, 2.5, 2.7), BREAD_EXTRAS),
  p('des_queso_miel', 'cat_desayunos', 'Queso Crema y Miel', 2.0, 'Cream Cheese & Pure Honey', STUDIO_IMAGES.desayunos, 'cocina', 3, breadVariants(2.0, 2.5, 2.7), BREAD_EXTRAS),
  p('des_tomate_aguacate', 'cat_desayunos', 'Tomate y Aguacate', 3.5, 'Tomato & Sliced Avocado', STUDIO_IMAGES.tostas, 'cocina', 4, breadVariants(3.5, 4.5, 5.5), BREAD_EXTRAS),
  p('des_mixto', 'cat_desayunos', 'Mixto (Jamón York y Queso)', 3.5, 'Ham & Melted Cheese', STUDIO_IMAGES.desayunos, 'cocina', 5, breadVariants(3.5, 4.5, 5.5), BREAD_EXTRAS),
  p('des_serrano', 'cat_desayunos', 'Jamón Serrano y Tomate', 3.5, 'Cured Serrano Ham & Tomato', STUDIO_IMAGES.desayunos, 'cocina', 6, breadVariants(3.5, 4.5, 5.5), BREAD_EXTRAS),
  p('des_tortilla_aguacate', 'cat_desayunos', 'Tortilla Francesa y Aguacate', 3.8, 'French Omelette & Avocado', STUDIO_IMAGES.huevos, 'cocina', 7, breadVariants(3.8, 4.8, 5.8), BREAD_EXTRAS),
  p('des_pavo_aguacate', 'cat_desayunos', 'Pavo, Tomate y Aguacate', 3.8, 'Turkey, Tomato & Avocado', STUDIO_IMAGES.tostas, 'cocina', 8, breadVariants(3.8, 4.8, 5.8), BREAD_EXTRAS),

  // TOSTAS
  p('tos_tomate_aguacate', 'cat_tostas', 'Tosta Tomate y Aguacate', 6.5, 'Fresh Tomato & Sliced Avocado', STUDIO_IMAGES.tostas, 'cocina', 1),
  p('tos_pavo_huevo', 'cat_tostas', 'Tosta Aguacate, Pavo y Huevo', 7.0, 'Avocado, Turkey & Farm Egg', STUDIO_IMAGES.tostas, 'cocina', 2),
  p('tos_bacon_cabra', 'cat_tostas', 'Tosta Bacon y Queso de Cabra', 7.5, 'Bacon, queso de cabra y cebolla caramelizada', STUDIO_IMAGES.tostas, 'cocina', 3),
  p('tos_salmon_semillas', 'cat_tostas', 'Tosta Salmón, Aguacate y Queso', 8.5, 'Salmón, aguacate, queso fresco y semillas', STUDIO_IMAGES.tostas, 'cocina', 4),
  p('tos_salmon_huevo', 'cat_tostas', 'Tosta Aguacate, Salmón y Huevo', 8.5, 'Avocado, Smoked Salmon & Egg', STUDIO_IMAGES.tostas, 'cocina', 5),
  p('tos_bacon_huevo', 'cat_tostas', 'Tosta Aguacate, Bacon y Huevo', 7.5, 'Avocado, Crispy Bacon & Egg', STUDIO_IMAGES.tostas, 'cocina', 6),

  // TORTILLAS O HUEVOS
  p('tor_bacon', 'cat_tortillas', 'Huevos Bacon, Aguacate y Tomate', 8.5, 'Servidos con tostadas', STUDIO_IMAGES.huevos, 'cocina', 1),
  p('tor_jamon', 'cat_tortillas', 'Huevos Jamón, Queso y Aguacate', 7.5, 'Servidos con tomate y tostadas', STUDIO_IMAGES.huevos, 'cocina', 2),
  p('tor_champi', 'cat_tortillas', 'Huevos Champiñones y Cebolla', 8.0, 'Servidos con tomate y tostadas', STUDIO_IMAGES.huevos, 'cocina', 3),
  p('tor_salmon', 'cat_tortillas', 'Huevos Salmón y Queso Fresco', 9.5, 'Salmón, queso fresco, aguacate y tostadas', STUDIO_IMAGES.huevos, 'cocina', 4),

  // BOCADILLOS (solo baguette/serranito, sin hamburguesa)
  p('boc_serranito', 'cat_bocadillos', 'Serranito', 3.8, 'Pollo, jamón serrano, pimiento verde y mayonesa', STUDIO_IMAGES.bocadillos, 'cocina', 1, breadVariants(3.8, 4.8, 5.8), BOCADILLO_EXTRAS),
  p('boc_pollo', 'cat_bocadillos', 'Pollo, Lechuga y Tomate', 3.8, 'Pollo plancha, lechuga, tomate y mayonesa', STUDIO_IMAGES.bocadillos, 'cocina', 2, breadVariants(3.8, 4.8, 5.8), BOCADILLO_EXTRAS),
  p('boc_lomo', 'cat_bocadillos', 'Lomo Adobado y Pimiento', 3.8, 'Lomo adobado, pimiento y mayonesa', STUDIO_IMAGES.bocadillos, 'cocina', 3, breadVariants(3.8, 4.8, 5.8), BOCADILLO_EXTRAS),
  p('boc_bacon', 'cat_bocadillos', 'Bacon y Queso', 3.8, 'Crispy Bacon & Melted Cheese', STUDIO_IMAGES.bocadillos, 'cocina', 4, breadVariants(3.8, 4.8, 5.8), BOCADILLO_EXTRAS),
  p('boc_pulled', 'cat_bocadillos', 'Pulled Pork y Cheddar', 3.8, 'Pulled pork, cheddar, huevo y mostaza', STUDIO_IMAGES.bocadillos, 'cocina', 5, breadVariants(3.8, 4.8, 5.8), BOCADILLO_EXTRAS),
  p('boc_mechada', 'cat_bocadillos', 'Carne Mechada', 3.8, 'Carne mechada, tomate y mayonesa', STUDIO_IMAGES.bocadillos, 'cocina', 6, breadVariants(3.8, 4.8, 5.8), BOCADILLO_EXTRAS),
  p('boc_atun', 'cat_bocadillos', 'Atún, Tomate y Lechuga', 3.8, 'Atún, tomate, lechuga y mayonesa', STUDIO_IMAGES.bocadillos, 'cocina', 7, breadVariants(3.8, 4.8, 5.8), BOCADILLO_EXTRAS),

  // SANDWICHES (solo sandwich club)
  p('san_mixto', 'cat_sandwiches', 'Sandwich Mixto', 3.5, 'Ham & Cheese Sandwich', STUDIO_IMAGES.sandwiches, 'cocina', 1),
  p('san_queso_tomate', 'cat_sandwiches', 'Queso, Tomate y Cebolla', 3.5, 'Cheese, Tomato & Onion', STUDIO_IMAGES.sandwiches, 'cocina', 2),
  p('san_blt', 'cat_sandwiches', 'Bacon, Lechuga y Tomate (BLT)', 5.0, 'Bacon, Lettuce & Tomato', STUDIO_IMAGES.sandwiches, 'cocina', 3),
  p('san_pollo', 'cat_sandwiches', 'Pollo, Lechuga y Tomate', 5.5, 'Pollo, lechuga, tomate y mayonesa', STUDIO_IMAGES.sandwiches, 'cocina', 4),
  p('san_lomo', 'cat_sandwiches', 'Lomo Adobado y Queso', 5.5, 'Lomo adobado, queso, tomate y mayonesa', STUDIO_IMAGES.sandwiches, 'cocina', 5),
  p('san_atun', 'cat_sandwiches', 'Atún, Lechuga y Tomate', 5.0, 'Atún, lechuga, tomate, cebolla y mayonesa', STUDIO_IMAGES.sandwiches, 'cocina', 6),
  p('san_bacon_huevo', 'cat_sandwiches', 'Bacon y Huevo', 5.0, 'Crispy Bacon & Fried Egg', STUDIO_IMAGES.sandwiches, 'cocina', 7),
  p('san_triple', 'cat_sandwiches', 'Sandwich Triple', 6.5, 'Pollo, bacon, queso, lechuga, tomate, mayonesa y huevo', STUDIO_IMAGES.sandwiches, 'cocina', 8),
  p('san_salmon', 'cat_sandwiches', 'Salmón y Queso Fresco', 6.0, 'Salmón, queso fresco, pepino, lechuga y huevo cocido', STUDIO_IMAGES.sandwiches, 'cocina', 9),

  // HAMBURGUESAS (solo hamburguesa gourmet con patatas)
  p('bur_solo_queso', 'cat_burgers', 'Burger Solo Queso', 9.0, 'Classic Cheeseburger', STUDIO_IMAGES.burgers, 'cocina', 1),
  p('bur_simple', 'cat_burgers', 'Burger Simple', 10.0, 'Lechuga, tomate y cebolla', STUDIO_IMAGES.burgers, 'cocina', 2),
  p('bur_completa', 'cat_burgers', 'Burger Completa', 13.0, 'Mayonesa, bacon, queso, lechuga, tomate, cebolla y huevo', STUDIO_IMAGES.burgers, 'cocina', 3),
  p('bur_alicia', 'cat_burgers', 'Burger Alicia', 11.5, 'Mayonesa, queso de cabra y pimiento', STUDIO_IMAGES.burgers, 'cocina', 4),
  p('bur_premium', 'cat_burgers', 'Burger Premium', 14.0, 'Pulled pork, bacon, cheddar, huevo y salsa BBQ', STUDIO_IMAGES.burgers, 'cocina', 5),
  p('bur_pollo', 'cat_burgers', 'Burger Pollo Crujiente', 10.0, 'Queso, lechuga, tomate y mayonesa', STUDIO_IMAGES.burgers, 'cocina', 6),

  // ENSALADAS (solo ensalada fresca)
  p('ens_alicia', 'cat_ensaladas', 'Ensalada Alicia', 7.5, 'Lechuga, maíz, zanahoria, tomate, cebolla, espárragos y atún', STUDIO_IMAGES.ensaladas, 'cocina', 1),
  p('ens_pollo', 'cat_ensaladas', 'Ensalada de Pollo', 10.0, 'Lechuga, tomate, maíz, espárragos, cebolla, pollo y queso', STUDIO_IMAGES.ensaladas, 'cocina', 2),
  p('ens_cesar', 'cat_ensaladas', 'Ensalada César', 10.0, 'Pollo crujiente, queso manchego, picatostes, semillas y salsa César', STUDIO_IMAGES.ensaladas, 'cocina', 3),
  p('ens_cabra', 'cat_ensaladas', 'Ensalada Queso de Cabra', 10.0, 'Queso de cabra, frutos secos, manzana verde, picatostes y balsámico', STUDIO_IMAGES.ensaladas, 'cocina', 4),
  p('ens_christian', 'cat_ensaladas', 'Ensalada by Christian', 10.0, 'Tomate, queso fresco, aguacate, huevo, semillas y balsámico', STUDIO_IMAGES.ensaladas, 'cocina', 5),

  // PARA PICAR (solo croquetas/tapas)
  p('pic_fingers', 'cat_picar', 'Fingers de Pollo con Patatas', 8.0, 'Crispy Chicken Fingers with Fries', STUDIO_IMAGES.picar, 'cocina', 1),
  p('pic_croquetas', 'cat_picar', 'Croquetas de Cocido', 7.5, 'Homemade Traditional Stew Croquettes', STUDIO_IMAGES.picar, 'cocina', 2),
  p('pic_boniatos', 'cat_picar', 'Boniatos Fritos', 4.0, 'Crispy Sweet Potato Fries', STUDIO_IMAGES.picar, 'cocina', 3),
  p('pic_patatas', 'cat_picar', 'Ración de Patatas Fritas', 3.0, 'Portion of French Fries', STUDIO_IMAGES.picar, 'cocina', 4),

  // APERITIVOS & COPAS
  p('cop_combinado', 'cat_copas', 'Combinado Estándar', 7.0, 'Ron / Vodka / Gin / Whisky', STUDIO_IMAGES.copas, 'barra', 1, [
    { label: 'Ron', price: 7.0 },
    { label: 'Vodka', price: 7.0 },
    { label: 'Gin', price: 7.0 },
    { label: 'Whisky', price: 7.0 },
  ]),
  p('cop_premium', 'cat_copas', 'Combinado Premium', 8.5, 'Premium Long Drink', STUDIO_IMAGES.copas, 'barra', 2),
  p('cop_aperol', 'cat_copas', 'Aperol Spritz', 6.0, 'Aperol Spritz Cocktail', STUDIO_IMAGES.copas, 'barra', 3),
  p('cop_anis', 'cat_copas', 'Anís', 2.8, 'Anise Liqueur', STUDIO_IMAGES.copas, 'barra', 4),
  p('cop_magno', 'cat_copas', 'Brandy Magno o Soberano', 4.5, 'Magno or Soberano Brandy', STUDIO_IMAGES.copas, 'barra', 5),
  p('cop_carlos1', 'cat_copas', 'Brandy Carlos I', 6.0, 'Carlos I Gran Reserva Brandy', STUDIO_IMAGES.copas, 'barra', 6),
  p('cop_baileys', 'cat_copas', 'Baileys', 5.0, 'Baileys Irish Cream', STUDIO_IMAGES.copas, 'barra', 7),
  p('cop_tiamaria', 'cat_copas', 'Tía María', 5.0, 'Tia Maria Coffee Liqueur', STUDIO_IMAGES.copas, 'barra', 8),
  p('cop_pacharan', 'cat_copas', 'Pacharán', 4.5, 'Navarrese Pacharán', STUDIO_IMAGES.copas, 'barra', 9),
];
