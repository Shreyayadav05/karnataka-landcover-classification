
// ======================================================
// PROJECT: Karnataka Land Cover Classification
// DATA: Sentinel-1 + Sentinel-2
// PLATFORM: Google Earth Engine
// ======================================================


// 1. STUDY AREA: KARNATAKA

var states = ee.FeatureCollection('FAO/GAUL/2015/level1');

var karnataka = states
  .filter(ee.Filter.eq('ADM0_NAME', 'India'))
  .filter(ee.Filter.eq('ADM1_NAME', 'Karnataka'));

var studyArea = karnataka.geometry();

var districts = ee.FeatureCollection('FAO/GAUL/2015/level2')
  .filter(ee.Filter.eq('ADM0_NAME', 'India'))
  .filter(ee.Filter.eq('ADM1_NAME', 'Karnataka'));

Map.centerObject(karnataka, 7);

Map.addLayer(
  karnataka.style({
    color: 'red',
    fillColor: '00000000',
    width: 2
  }),
  {},
  'Karnataka Boundary'
);

Map.addLayer(
  districts.style({
    color: 'yellow',
    fillColor: '00000000',
    width: 1
  }),
  {},
  'District Boundaries'
);


// 2. DATE RANGE

var startDate = '2024-01-01';
var endDate = '2025-01-01';


// 3. SENTINEL-1 SAR DATA

var sentinel1 = ee.ImageCollection('COPERNICUS/S1_GRD')
  .filterBounds(studyArea)
  .filterDate(startDate, endDate)
  .filter(ee.Filter.eq('instrumentMode', 'IW'))
  .filter(
    ee.Filter.listContains(
      'transmitterReceiverPolarisation', 'VV'
    )
  )
  .filter(
    ee.Filter.listContains(
      'transmitterReceiverPolarisation', 'VH'
    )
  )
  .select(['VV', 'VH']);

print('Sentinel-1 image count:', sentinel1.size());

var sentinel1Composite = sentinel1
  .median()
  .clip(studyArea);

Map.addLayer(
  sentinel1Composite.select('VV'),
  {
    min: -25,
    max: 0
  },
  'Sentinel-1 VV'
);

Map.addLayer(
  sentinel1Composite.select('VH'),
  {
    min: -30,
    max: -5
  },
  'Sentinel-1 VH'
);


// 4. SENTINEL-2 OPTICAL DATA

var sentinel2 = ee.ImageCollection(
  'COPERNICUS/S2_SR_HARMONIZED'
)
  .filterBounds(studyArea)
  .filterDate(startDate, endDate)
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 30));

print('Sentinel-2 image count:', sentinel2.size());


// Cloud and shadow masking using SCL band

function maskClouds(image) {
  var scl = image.select('SCL');

  var mask = scl.neq(3)    // Cloud shadow
    .and(scl.neq(8))       // Medium probability cloud
    .and(scl.neq(9))       // High probability cloud
    .and(scl.neq(10))      // Cirrus
    .and(scl.neq(11));     // Snow or ice

  return image
    .updateMask(mask)
    .select(['B2', 'B3', 'B4', 'B8'])
    .divide(10000);
}

var cleanSentinel2 = sentinel2.map(maskClouds);

var sentinel2Composite = cleanSentinel2
  .median()
  .clip(studyArea);

Map.addLayer(
  sentinel2Composite,
  {
    bands: ['B4', 'B3', 'B2'],
    min: 0,
    max: 0.3
  },
  'Sentinel-2 True Colour'
);


// 5. COMBINE SENTINEL-1 AND SENTINEL-2

var fusedImage = sentinel1Composite
  .addBands(sentinel2Composite);

print('Fused satellite image:', fusedImage);
print('Fused image bands:', fusedImage.bandNames());


// 6. ESA WORLDCOVER REFERENCE DATA

var worldCover = ee.ImageCollection(
  'ESA/WorldCover/v200'
).first().select('Map').clip(studyArea);

Map.addLayer(
  worldCover,
  {
    min: 10,
    max: 100,
    palette: [
      '006400',
      'ffbb22',
      'ffff4c',
      'f096ff',
      'fa0000',
      'b4b4b4',
      'f0f0f0',
      '0064c8',
      '0096a0',
      '00cf75',
      'fae6a0'
    ]
  },
  'ESA WorldCover Reference'
);


// 7. FIVE LAND-COVER CLASSES

// Original WorldCover codes:
// 10 = Tree cover
// 40 = Cropland
// 50 = Built-up
// 80 = Permanent water bodies
// 60 = Bare / sparse vegetation

var classValues = [10, 40, 50, 80, 60];

var classNames = [
  'Forest',
  'Agriculture',
  'Urban',
  'Water',
  'Bare Land'
];

var labels = worldCover
  .remap(classValues, [0, 1, 2, 3, 4], -1)
  .rename('label');

var validLabels = labels.updateMask(labels.neq(-1));

var classPalette = [
  '006400', // Forest
  'ffff00', // Agriculture
  'ff0000', // Urban
  '0064c8', // Water
  'b4b4b4'  // Bare land
];

Map.addLayer(
  validLabels,
  {
    min: 0,
    max: 4,
    palette: classPalette
  },
  'Five Land-Cover Classes'
);


// 8. STUDY AREA INFORMATION

print('Karnataka boundary:', karnataka);
print('Number of districts:', districts.size());

print(
  'Approximate study area in sq. km:',
  studyArea.area().divide(1000000)
);

print('Land-cover class names:', classNames);

print('Project data collection completed.');

