// Google Earth Engine (Code Editor) · Meuse floodplain study area, Stein (NL)
// Builds a cloud-free Sentinel-2 true-colour composite and NDVI over the 153 soil samples,
// shows them on the map and exports the composite as a GeoTIFF to your Google Drive.
// Paste into https://code.earthengine.google.com and press Run.

// 1. Study area: extent of the samples (WGS84) plus ~500 m margin
var aoi = ee.Geometry.Rectangle([5.705, 50.948, 5.785, 51.000]);
Map.centerObject(aoi, 13);

// 2. Season of the composite (change to the year and months you want)
var START = '2024-04-01', END = '2024-09-30';

// 3. Sentinel-2 surface reflectance, clouds masked with the scene classification layer
function maskS2(img) {
  var scl = img.select('SCL');
  var clear = scl.neq(3).and(scl.neq(8)).and(scl.neq(9)).and(scl.neq(10)).and(scl.neq(11));
  return img.updateMask(clear).divide(10000).copyProperties(img, ['system:time_start']);
}
var s2 = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filterBounds(aoi).filterDate(START, END)
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 40))
  .map(maskS2);
print('Sentinel-2 scenes used:', s2.size());

var composite = s2.median().clip(aoi);
var ndvi = composite.normalizedDifference(['B8', 'B4']).rename('NDVI');

Map.addLayer(composite, {bands: ['B4', 'B3', 'B2'], min: 0.0, max: 0.18, gamma: 1.2}, 'Sentinel-2 true colour');
Map.addLayer(ndvi, {min: 0, max: 0.9, palette: ['a50026', 'f46d43', 'fee08b', 'a6d96a', '1a9850']}, 'NDVI', false);

// 4. The soil samples: upload data/meuse_som_153.csv as a table asset (x, y in EPSG:28992)
//    and replace the path below, or comment these lines out.
// var pts = ee.FeatureCollection('users/<your_name>/meuse_som_153')
//   .map(function (f) { return f.setGeometry(ee.Geometry.Point([f.getNumber('x'), f.getNumber('y')], 'EPSG:28992')); });
// Map.addLayer(pts, {color: 'ffb000'}, 'Soil samples (153)');

// 5. Export the composite (10 m) for QGIS
Export.image.toDrive({
  image: composite.select(['B2', 'B3', 'B4', 'B8']).addBands(ndvi).toFloat(),
  description: 'meuse_s2_composite', region: aoi, scale: 10, crs: 'EPSG:28992', maxPixels: 1e9
});
