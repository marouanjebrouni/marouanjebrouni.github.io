# Digital mapping of soil organic matter (Meuse dataset)

**Author:** Marouan Jebrouni, State Engineer in Agronomy (IAV Hassan II, Data Science in Agriculture)

This project maps topsoil organic matter (SOM) from 153 sample points and compares three approaches:
ordinary kriging, a Random Forest with landscape covariates, and regression kriging (Random Forest +
kriging of its residuals). Every map comes with its uncertainty, and predictions are tested with both
random and spatial cross-validation.

## Key results

| Method | RMSE (random CV) | R² | RMSE (spatial CV) | R² |
|---|---|---|---|---|
| Ordinary kriging, nugget fixed at 0 (initial version) | 2.38 % | 0.51 | 3.02 % | 0.22 |
| Ordinary kriging, nugget estimated | 2.44 % | 0.49 | 2.88 % | 0.29 |
| Random Forest (distance to river, elevation, x, y) | 2.09 % | 0.63 | 2.46 % | 0.48 |
| Regression kriging | 2.12 % | 0.62 | 2.39 % | 0.51 |

- SOM is higher close to the river (Spearman ρ = −0.66 with distance).
- Final variogram: spherical model, range ≈ 884 m, nugget = 26 % of the sill.
- With the nugget estimated, the 90 % prediction interval contains 90 % of the observations
  (82 % with the nugget fixed at 0).
- Final map: 5.9 km²; SOM above 8 % on 39 % of the area, 4–8 % on 56 %, below 4 % on 6 %.

## Contents

```
code/soil_om_mapping.py         full pipeline (analysis, maps, figures, exports)
data/meuse.txt                  raw data (155 points)
data/meuse_som_153.csv          the 153 points used
results/cv_metrics.csv          RMSE, R², bias, MAE per method and validation scheme
results/cv_predictions.csv      the 765 cross-validation predictions
results/som_kriging_grid.csv    40 m grid: predicted SOM and kriging standard deviation
results/results.json            every number quoted in the case study
gis/*.asc                       ESRI ASCII grids (RD New, EPSG:28992), ready for QGIS
figures/fig1-5_*.png            the five report figures
figures/fig0_study_area.png     the samples and kriged map on Sentinel-2 imagery
gee/study_area_sentinel2.js     Google Earth Engine script: Sentinel-2 composite + NDVI of the area
```

## Reproduce

```bash
pip install -r requirements.txt
python code/soil_om_mapping.py data/meuse.txt .
```

The analysis takes about 40 seconds. Random seeds are fixed, so the numbers above are reproduced
exactly with the versions in `requirements.txt`. In QGIS, assign EPSG:28992 (Amersfoort / RD New)
to the `.asc` files.

## Study-area imagery

The satellite view in `fig0_study_area.png` is the Sentinel-2 cloudless mosaic by EOX IT Services GmbH
(https://s2maps.eu, contains modified Copernicus Sentinel data, licence CC BY-NC-SA 4.0). To build your own
composite, open `gee/study_area_sentinel2.js` in the Google Earth Engine Code Editor and press Run.

## Data

The "meuse" dataset (floodplain of the river Meuse near Stein, the Netherlands), distributed with the
R package `sp` and bundled with scikit-gstat; original survey: Rikken & Van Rijn (1993), Utrecht
University field report. It is used here as a methodological exercise: it does not describe a
Moroccan soil.

## References

- Breiman (2001). Random Forests. *Machine Learning* 45, 5–32. https://doi.org/10.1023/A:1010933404324
- Hengl, Heuvelink & Rossiter (2007). About regression-kriging: from equations to case studies. *Computers & Geosciences* 33, 1301–1315. https://doi.org/10.1016/j.cageo.2007.05.001
- Mälicke (2022). SciKit-GStat 1.0. *Geoscientific Model Development* 15, 2505–2532. https://doi.org/10.5194/gmd-15-2505-2022
- Pebesma (2004). Multivariable geostatistics in S: the gstat package. *Computers & Geosciences* 30, 683–691. https://doi.org/10.1016/j.cageo.2004.03.012
- Pribyl (2010). A critical review of the conventional SOC to SOM conversion factor. *Geoderma* 156, 75–83. https://doi.org/10.1016/j.geoderma.2010.02.003
- Roberts et al. (2017). Cross-validation strategies for data with temporal, spatial, hierarchical, or phylogenetic structure. *Ecography* 40, 913–929. https://doi.org/10.1111/ecog.02881
