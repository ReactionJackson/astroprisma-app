// The book's planet shape d6 per ring, as moon counts.
export const MOON_COUNTS = { 1: [0, 1, 0], 2: [1, 2, 0], 3: [2, 0, 0] };

export const WORLDS = {
  GAIAN: {
    temperature: [10, 50],
    climate: {
      cold: ["COLD DESERT", "FROST STEPPE"],
      temperate: ["SEMI-ARID", "ARID STEPPE"],
      hot: ["HOT DESERT", "ARID"],
      searing: ["HYPERARID", "HOT DESERT"],
    },
  },
  CALORIAN: {
    temperature: [60, 160],
    climate: ["VOLCANIC", "GEOTHERMAL", "TECTONIC"],
  },
  VAPORIAN: {
    temperature: [-170, -110],
    climate: ["CYCLONIC", "SUPERCELL STORMS", "ZONAL JET STREAMS"],
  },
  AQUARIAN: {
    temperature: [0, 30],
    climate: {
      frozen: ["GLACIAL", "ICE-BOUND OCEAN"],
      cold: ["SUBPOLAR OCEANIC", "MARITIME POLAR"],
      temperate: ["OCEANIC", "MARITIME"],
      hot: ["TROPICAL MARINE", "MONSOONAL"],
      searing: ["SUPERHUMID", "HYPERTHERMAL"],
    },
  },
  SYLVANIAN: {
    temperature: [20, 40],
    climate: {
      cold: ["COLD RAINFOREST", "BOREAL"],
      temperate: ["HUMID SUBTROPICAL", "TEMPERATE FOREST"],
      hot: ["RAINFOREST", "EQUATORIAL"],
      searing: ["HOTHOUSE", "SUPERHUMID"],
    },
  },
  ECUMENOPOLIS: {
    temperature: [5, 30],
    climate: ["URBAN HEAT ISLAND", "PHOTOCHEMICAL SMOG", "ACID RAIN"],
  },
};

export const SATELLITES = {
  ASTEROID: {
    temperature: [-150, -60],
    climate: ["AIRLESS"],
  },
  "CRATER MOON": {
    temperature: [-170, 120],
    climate: ["AIRLESS", "METEORITE IMPACTS"],
  },
  "NUCLEAR MOON": {
    temperature: [-60, 10],
    climate: ["NUCLEAR WINTER", "FALLOUT", "IRRADIATED"],
  },
  "FROST MOON": {
    temperature: [-220, -130],
    climate: ["CRYOGENIC", "CRYOVOLCANIC", "POLAR"],
  },
  "VOLCANIC MOON": {
    temperature: [90, 400],
    climate: ["VOLCANIC", "SULPHURIC", "PYROCLASTIC"],
  },
  "HOLLOW MOON": {
    sealed: true,
    temperature: [16, 26],
    climate: ["CLIMATE CONTROLLED", "GREENHOUSE", "REGULATED"],
  },
};

export const STRUCTURES = {
  SETTLEMENT: {
    rings: [1, 2, 3],
    sealed: true,
    temperature: [16, 24],
    climate: ["CLIMATE CONTROLLED", "REGULATED"],
  },
  "ORBITAL STATION": {
    rings: [1, 2, 3],
    sealed: true,
    temperature: [16, 24],
    climate: ["CLIMATE CONTROLLED", "REGULATED"],
  },
  "RESEARCH OUTPOST": {
    rings: [2],
    sealed: true,
    temperature: [12, 22],
    climate: ["CLIMATE CONTROLLED", "STERILE"],
  },
  "PIRATE HIDEOUT": {
    rings: [3],
    sealed: true,
    temperature: [5, 20],
    climate: ["POORLY REGULATED", "UNREGULATED"],
  },
  "DERELICT CRUISER": {
    rings: [2, 3],
    temperature: [-150, -20],
    climate: ["UNREGULATED", "DEPRESSURISED"],
  },
  "HELIOS FARM": {
    rings: [1],
    temperature: [80, 250],
    climate: ["SOLAR EXPOSED", "FLARE-PRONE"],
  },
};
