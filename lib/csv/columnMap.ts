export const CSV_COLUMN_MAP = {
  "Antz Animal Id": "antzAnimalId",
  "Micro Chip": "microChip",
  "Ring Number": "ringNumber",
  "Scientific Name": "scientificName",
  "Common Name": "commonName",
  Gender: "gender",
  "Identifier Type": "identifierType",
  "Identifier Value": "identifierValue",
  "Type Of Animal": "typeOfAnimal",
  "Animal Count": "animalCount",
  // Source system exports this header with a typo ("Facilty") — isolated here.
  "Site/Facilty": "site",
  "Section Name": "sectionName",
  "Enclosure Name": "enclosureName",
  "Organization Name": "organizationName",
  "Breed Name": "breedName",
  "Morph Name": "morphName",
  Weight: "weightRaw",
  Age: "ageRaw",
  "Accession Date": "accessionDate",
  "Accession Type": "accessionType",
  "Birth Date": "birthDate",
  "Added On Antz": "addedOnAntz",
  Class: "class",
  Order: "order",
  Family: "family",
  Genus: "genus",
} as const;

// Order matters — this is also used to lay out the exported .xlsx in the same
// column order as the original Antz export.
export const CSV_HEADERS = Object.keys(CSV_COLUMN_MAP);
export type MappedField = (typeof CSV_COLUMN_MAP)[keyof typeof CSV_COLUMN_MAP];
