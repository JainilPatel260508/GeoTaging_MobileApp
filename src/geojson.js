const { catchmentName, validCoordinates } = require('./records');

function locationCollection(records) {
  const features = records.filter(validCoordinates).map(record => ({
    type: 'Feature',
    id: record.id,
    geometry: { type: 'Point', coordinates: [record.longitude, record.latitude] },
    properties: {
      catchment: catchmentName(record),
      species: record.species,
      count: record.count,
      createdAt: record.createdAt,
    },
  }));
  return { type: 'FeatureCollection', features };
}

// No file is created and no share sheet is requested for an empty collection.
async function shareCollection(collection, writeFile, shareFile) {
  if (!collection.features.length) return;
  const uri = await writeFile(JSON.stringify(collection));
  await shareFile(uri);
}

module.exports = { locationCollection, shareCollection };
