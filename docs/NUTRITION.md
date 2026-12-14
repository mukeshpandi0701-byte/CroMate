# Calculation notes

## Energy and macros

The [Mifflin–St Jeor study](https://pubmed.ncbi.nlm.nih.gov/2305711/) describes predicted resting energy expenditure. CroMate uses the requested simplified equation, shown as estimated BMR in kcal/day. Weight is in kilograms, height in centimetres and age in completed years.

- BMR = 10 × weight + 6.25 × height − 5 × age + sex constant (+5 male, −161 female).
- Estimated maintenance or TDEE = BMR × activity. CroMate uses user-selected multipliers of 1.2 sedentary, 1.375 lightly active, 1.55 moderate, 1.725 very active and 1.9 extra active. These are approximations separate from the resting equation.
- BMI = kg / metres². This size index does not measure body fat or overall health.
- Maintenance and general nutrition use TDEE. Loss subtracts 5% initially, gain and muscle support add 5%. Users can adjust from 0–10%. Custom energy is limited to ±15% of maintenance. The app withholds automatic targets outside 1,200–5,000 kcal, below estimated BMR, outside BMI 16–50 or for weight loss below BMI 18.5. These are software guardrails, not clinical safety thresholds. The equation may extrapolate beyond the study population.
- Protein and fat default to 20% and 30% of energy. Set protein to 10–35% and fat to 20–35%, leaving at least 45% carbohydrate. Grams = allocated energy divided by 4 for carbohydrate and protein or 9 for fat. Use unrounded values for calculations. Published food calories may differ. Fibre uses age/sex AI unless manually set.
- Added sugar and saturated fat are ceilings of 10% of energy each, based on [Dietary Guidelines for Americans 2020–2025](https://www.dietaryguidelines.gov/sites/default/files/2021-03/Dietary_Guidelines_for_Americans-2020-2025.pdf). Total sugar is tracked without an invented target. Sodium uses 2,300 mg as a CDRR threshold, distinct from its 1,500 mg AI and from a UL.

## Reference editions

New profiles default to the Indian option. [ICMR-NIN Nutrient Requirements for Indians 2020, brief note, tables 3 and 4](https://www.nin.res.in/rdabook/brief_note.pdf#page=6) supplies sex-specific recommended dietary allowances and estimated average requirements for calcium, magnesium, iron, zinc, iodine, folate DFE, vitamin B12 and vitamin C. CroMate limits this first selection to ages 19–39 as a product scope decision. The brief note does not establish this exact age band. EAR is context only. The app compares against RDA and does not carry a Canadian upper limit onto an Indian reference. For all other ages or nutrients the app identifies the Canadian fallback in the breakdown. Activity-dependent and incompatible equivalent values are excluded from this initial selection. Special-care profiles still suppress targets.

Health Canada’s North American Dietary Reference Intake web tables, snapshot 2026-12-13, provide [vitamins and choline](https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables/reference-values-vitamins.html), [elements](https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables/reference-values-elements.html) and [macronutrients](https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables/reference-values-macronutrients.html). These remain the default for existing profiles and the explicitly labelled fallback for the Indian option. Use the 14–18 column only at 18, then 19–30, 31–50, 51–70 and over 70. Sex, age band, amount, intake type, source and edition are in the seed, with units joined through nutrient_definitions.

RDA means recommended dietary allowance, AI adequate intake, UL tolerable upper intake level and CDRR chronic disease risk reduction intake. Only ULs comparable with total reported intake are applied. For example, magnesium limits on supplemental sources and vitamin A limits on preformed retinol cannot be evaluated from total food magnesium or total RAE. Unknown limits remain null. At 90% a comparable limit is marked approaching. Reported values above a threshold remain visible even with partial coverage.

Vitamin A uses µg RAE, folate µg DFE, B3 mg NE and vitamin E mg α-tocopherol. K1 is the tracked vitamin K form. FDC fluoride in µg is divided by 1,000 for mg. Nutrients that cannot be matched are unknown. Quantities are rounded only for display.

## Logging

Each nutrient is multiplied by grams / 100. Reported zero is a value. An empty set has no total. A mixed set reports known contributions and coverage. Recipes require complete ingredient data per nutrient, divide by cooked grams for per-weight composition and by serving count for per-serving estimates. There is no assumed cooking retention or water loss. Weigh the final dish.

Complete days are explicitly marked in Diary. Only completed days with all foods reporting the selected nutrient contribute to averages. A confirmed empty day counts as zero in trends. Other missing days stay unknown. Historical charts compare snapshots with the current target, without reconstructing previous profile settings. Suggestions rank positive reported amounts per 100 g among diet-compatible library foods. They are examples of food sources, not recommended portions or medical advice.
