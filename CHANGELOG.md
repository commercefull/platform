# Changelog

## [1.10.0](https://github.com/commercefull/platform/compare/v1.9.1...v1.10.0) (2026-12-20)


### Features

* **notification,shipping:** add delivery provider and carrier adapter ports ([b09221f](https://github.com/commercefull/platform/commit/b09221f115fa9de4bf3d1b53b8a2c176b47059c9))


### Bug Fixes

* close seam-enforcement gaps found in abstraction review verification ([72fd7cb](https://github.com/commercefull/platform/commit/72fd7cbfba49b4a7de846ed080b6edda1267df56))
* **deps:** bump transitive semver ^6.3.1 bucket to 6.3.2 ([22f7f15](https://github.com/commercefull/platform/commit/22f7f1586ac0de3f01a1c876f297a9ca1c6431d4))
* **deps:** bump transitive semver to 7.8.6 for GHSA-rfgr-cjwv-66j6 ([ae35dab](https://github.com/commercefull/platform/commit/ae35dabed70051df1c5fe40f7d472ff95e51f7af))

## [1.9.1](https://github.com/commercefull/platform/compare/v1.9.0...v1.9.1) (2026-12-14)


### Bug Fixes

* align admin create forms and create-path bugs with controller contracts ([5484a86](https://github.com/commercefull/platform/commit/5484a86875931a9b27abedcb6aa08313efb74b3b))
* resolve admin portal crashes and data bugs found by e2e sweep ([07d6869](https://github.com/commercefull/platform/commit/07d6869c4672eb6cc637525e9271065172c67111))
* resolve CI check failures from admin portal work ([1bca74f](https://github.com/commercefull/platform/commit/1bca74f98ec37fc1137cdc7e873d6079f40b463d))
* restore dev server boot after dependency upgrades ([b551181](https://github.com/commercefull/platform/commit/b55118144f888c5af4785bd323cc26f4955aae20))

## [1.9.0](https://github.com/commercefull/platform/compare/v1.8.1...v1.9.0) (2026-12-12)


### Features

* **platform:** remediate Dec 2026 staff engineering review findings ([9839035](https://github.com/commercefull/platform/commit/983903530f3ccc191b0bc67d676ceeb47e0a4d78))


### Bug Fixes

* **returns:** repair store credit ledger insert parameter typing ([d1e7224](https://github.com/commercefull/platform/commit/d1e7224f3ff45c373c56fb99edc009e5320ea140))
* **test:** align indexed-access baseline after runtime metrics shim ([e6cc465](https://github.com/commercefull/platform/commit/e6cc465ea12e600295eb5c6ac03341edbf33c08a))
* **test:** drop detectOpenHandles from test:int so worker recycling applies ([4d2aa0b](https://github.com/commercefull/platform/commit/4d2aa0b766fd17c3d2ccffa37d88c64da0f74fc0))
* **test:** recycle jest workers and release retained handles in integration harness ([a474275](https://github.com/commercefull/platform/commit/a474275382b453494bd87e496fc0541919e0b9e6))

## [1.8.1](https://github.com/commercefull/platform/compare/v1.8.0...v1.8.1) (2026-12-06)


### Bug Fixes

* **api:** resolve integration regressions from security hardening ([879aaa1](https://github.com/commercefull/platform/commit/879aaa1ca4092484e95440ae3ea6f26c721f8101))
* **security:** remediate security-review-2026-12 findings and Sept re… ([0c40028](https://github.com/commercefull/platform/commit/0c40028df5ac0f4da61efdd7eb249c0cae91ecd5))
* **security:** remediate security-review-2026-12 findings and Sept residuals ([95afd16](https://github.com/commercefull/platform/commit/95afd162bbdbee9532a9ed847b9b3374e115f2eb))
* **tests:** regenerate openapi docs and send same-origin headers in int test client ([2ce8e45](https://github.com/commercefull/platform/commit/2ce8e45458ff64395c72cf2cf1cfa170484a27e9))

## [1.8.0](https://github.com/commercefull/platform/compare/v1.7.4...v1.8.0) (2026-12-04)


### Features

* **media:** add DAM integration with asset import, linking, and proxy routes ([7a3f121](https://github.com/commercefull/platform/commit/7a3f12128083c16a5853f0f6048c640aca70f796))

## [1.7.4](https://github.com/commercefull/platform/compare/v1.7.3...v1.7.4) (2026-11-03)


### Bug Fixes

* **fulfillment:** throw typed domain error for invalid DeliveryPromise window ([795adb6](https://github.com/commercefull/platform/commit/795adb6c8cecafcb10967975591891e5b130c27d))
* **localization:** restrict generic translations to implemented entity types ([dc205f3](https://github.com/commercefull/platform/commit/dc205f368314a52d3f52f60e6b90e54d800ac527))
* **pricing:** inject loyalty and membership singletons instead of new instances ([2f3b1b5](https://github.com/commercefull/platform/commit/2f3b1b59e158a6d5b8cf87374e9b90586eb567a2))
* repair queries against non-existent tables and add missing identity schema ([0112352](https://github.com/commercefull/platform/commit/011235287d9f33b4c7a6014c53591944041ca6d5))
* **tax:** coerce startDate in rate creation instead of trusting body type ([5122e28](https://github.com/commercefull/platform/commit/5122e283ff97ede3c94c08288bb6175fda19671f))

## [1.7.3](https://github.com/commercefull/platform/compare/v1.7.2...v1.7.3) (2026-11-02)

### Bug Fixes

- **deps:** bump minimatch to 11.0.3 for globparts DoS advisory ([be2f433](https://github.com/commercefull/platform/commit/be2f433bedd320df931183ab2c6d7657058cd6eb))

## [1.7.2](https://github.com/commercefull/platform/compare/v1.7.1...v1.7.2) (2026-11-02)

### Bug Fixes

- **pricing:** preserve API field aliases in row mappers ([9be93d7](https://github.com/commercefull/platform/commit/9be93d77ba6a6ea8a71044d4810195d1483e544d))

## [1.7.1](https://github.com/commercefull/platform/compare/v1.7.0...v1.7.1) (2026-11-02)

### Bug Fixes

- **deps:** patch dependabot security vulnerabilities ([52ace8e](https://github.com/commercefull/platform/commit/52ace8ecac38118c4953f95012f26233225500de))

## [1.7.0](https://github.com/commercefull/platform/compare/v1.6.0...v1.7.0) (2026-11-01)

### Features

- add country-neutral global commerce platform with market-driven expansion ([a26b759](https://github.com/commercefull/platform/commit/a26b759ea1a93194c4d8dcd6cfc1943fb03d980f))
- add country-neutral global commerce platform with market-driven… ([fffa18f](https://github.com/commercefull/platform/commit/fffa18fd1ea33e15395c60019fc62a1502d8e0eb))

## [1.6.0](https://github.com/commercefull/platform/compare/v1.5.0...v1.6.0) (2026-10-05)

### Features

- centralize Express behind libs/http facade ([6db2476](https://github.com/commercefull/platform/commit/6db2476b08c3156ae05c26bf67a18406c787bf0b))
- **events:** dedicated worker entrypoint for event consumers ([1670dc6](https://github.com/commercefull/platform/commit/1670dc6366bf9c2a76dcecbea6c233bfa41048c3))
- **events:** pluggable event transports for cloud pub/sub providers ([b8ed763](https://github.com/commercefull/platform/commit/b8ed7639803b9a4d9ba88b16b3115849894a1633))
- pluggable cache and session backends (postgres/redis) ([493b6be](https://github.com/commercefull/platform/commit/493b6be67bf4877ef55d54d183bdfd36174cef68))
- pluggable cache and session backends (postgres/redis) ([ab4cf53](https://github.com/commercefull/platform/commit/ab4cf53d0fac017e9ed8bf12c0734cd3cc7fadf5))
- **recommendation:** deterministic product recommendations module ([35d075c](https://github.com/commercefull/platform/commit/35d075cb1da015cbe26c98e060b6d1d547485985))
- regional multi-store, multi-channel commerce rollout ([5a8a5f7](https://github.com/commercefull/platform/commit/5a8a5f7e8e89546b09e9073b5c00afe6747efdd0))

### Bug Fixes

- add topic prefix to theme, tracking, pagebuilder, audit routers ([1ffbc2d](https://github.com/commercefull/platform/commit/1ffbc2dddf4917aef9bc2bbb144f8876757a5f85))
- ban all expect([array]).toContain patterns in ESLint ([14c2150](https://github.com/commercefull/platform/commit/14c2150645242db88478d25157818609409ff3f6))
- ban expect([array].includes(x)).toBe(true) pattern in tests ([a631af1](https://github.com/commercefull/platform/commit/a631af12709d25e2048a5ec28206c0add2a2632e))
- bump CI to Node 22 for connect-redis@10 compatibility ([667d0b1](https://github.com/commercefull/platform/commit/667d0b196616cea7b3735e6cad8ebd01d1f35996))
- CI integration tests and dependency-cruiser failures ([2eea258](https://github.com/commercefull/platform/commit/2eea25890a1fe3e04842b91741106a51df18fe90))
- correct column names in low-stock-check and table name in session-cleanup ([359eedb](https://github.com/commercefull/platform/commit/359eedb01e5190ff7969170a1c40ce8b2627f1f8))
- correct schema names, UUID validation, and duplicate-key handling ([59d245a](https://github.com/commercefull/platform/commit/59d245aea9f33d4e57482f83e3e63ed1e6daf4c8))
- **deps:** bump multer to 2.4.0 for orphaned disk-upload advisory ([bc1e2f9](https://github.com/commercefull/platform/commit/bc1e2f93329047ea30777ce49c71139283187498))
- **deps:** bump multer to 2.4.0 for orphaned disk-upload advisory ([2c5a61d](https://github.com/commercefull/platform/commit/2c5a61d5610ddcdedb0840c26858fa1c4fd67189))
- docs header backgroung color ([d7373a3](https://github.com/commercefull/platform/commit/d7373a3b9c5a8915201ab7ddfc91c14f5f152964))
- enforce single HTTP status assertions in integration tests ([9b3cda3](https://github.com/commercefull/platform/commit/9b3cda358905f73f78c4b8c1acccbcb19191f0e0))
- exempt redis backend impls from ioredis import restriction ([cd765e9](https://github.com/commercefull/platform/commit/cd765e9416c23501a0a31ae1be8c089706bfea88))
- fashion seed schema mismatches ([50a32db](https://github.com/commercefull/platform/commit/50a32db3c73213d9dcc88fe71edfa969f5cdf3f3))
- ignore dotenv tips lines in snapshot stderr filter ([dbc19f5](https://github.com/commercefull/platform/commit/dbc19f5d32a1b9d50fa717a530000d52227c6940))
- ignore dotenv tips lines in snapshot stderr filter ([8d14071](https://github.com/commercefull/platform/commit/8d140715a9817f2000e0c05bc76ce45ed98fa319))
- **inventory:** repair store-location create broken by uuid PK conversion ([3366711](https://github.com/commercefull/platform/commit/3366711fe6b169314df0e7f5943bc23277cd3a3b))
- **migrations:** align recommendation tables to standard, fold brandId alter ([b44bffb](https://github.com/commercefull/platform/commit/b44bffb894b612963c9d8692bf15a68938819792))
- **migrations:** attribute storeUser to identity module ([b3ea5d1](https://github.com/commercefull/platform/commit/b3ea5d1165e5c6a092a1cee877ea30996bd709a9))
- **migrations:** enforce uuid+uuidv7 PK convention on 2026+ tables ([bde5597](https://github.com/commercefull/platform/commit/bde559744a5acf3b5b45925b4f23828ba25c1073))
- remove non-existent metadata column from fashion attributes seed ([aaf13f8](https://github.com/commercefull/platform/commit/aaf13f8511d87b4892b2a7273d36e6bcfac40c0f))
- require PostgreSQL 18 across all infrastructure ([b35412d](https://github.com/commercefull/platform/commit/b35412db921507038b4f5c8d7138810167ab82cc))
- return ISO string from unixTimestamp() for PostgreSQL timestamp columns ([2491f28](https://github.com/commercefull/platform/commit/2491f28f3a7d1a841ed219e597d71bad212b9def))
- seed supportedCurrencies array literal for PostgreSQL ([37ae55f](https://github.com/commercefull/platform/commit/37ae55f71baf05071b4496b8bdeaef6ab91b1111))
- **seeds:** seed pickup location after the store it references ([fb4cf27](https://github.com/commercefull/platform/commit/fb4cf27107ea3068c8192f7a69e14224f4df1f8c))
- **theme:** use UUID ids for built-in themes after uuid PK conversion ([8d6a88d](https://github.com/commercefull/platform/commit/8d6a88d10a1214068b39c0e83cdf2c99c74e9bf2))

### Performance Improvements

- index-backed product search via pg_trgm + UNION rewrite ([28f35d2](https://github.com/commercefull/platform/commit/28f35d2475b9fda85b7f551319fa77ceba326ebe))
- index-backed product search via pg_trgm + UNION rewrite ([6b37022](https://github.com/commercefull/platform/commit/6b37022648f4cae28c75b6db9de18cc154873581))

## [1.4.1](https://github.com/commercefull/platform/compare/v1.4.0...v1.4.1) (2026-09-30)

### Bug Fixes

- ignore dotenv tips lines in snapshot stderr filter ([dbc19f5](https://github.com/commercefull/platform/commit/dbc19f5d32a1b9d50fa717a530000d52227c6940))
- ignore dotenv tips lines in snapshot stderr filter ([8d14071](https://github.com/commercefull/platform/commit/8d140715a9817f2000e0c05bc76ce45ed98fa319))

## [1.4.0](https://github.com/commercefull/platform/compare/v1.3.2...v1.4.0) (2026-09-30)

### Features

- **events:** dedicated worker entrypoint for event consumers ([1670dc6](https://github.com/commercefull/platform/commit/1670dc6366bf9c2a76dcecbea6c233bfa41048c3))
- **events:** pluggable event transports for cloud pub/sub providers ([b8ed763](https://github.com/commercefull/platform/commit/b8ed7639803b9a4d9ba88b16b3115849894a1633))

## [1.3.2](https://github.com/commercefull/platform/compare/v1.3.1...v1.3.2) (2026-09-29)

### Bug Fixes

- **deps:** bump multer to 2.4.0 for orphaned disk-upload advisory ([bc1e2f9](https://github.com/commercefull/platform/commit/bc1e2f93329047ea30777ce49c71139283187498))
- **deps:** bump multer to 2.4.0 for orphaned disk-upload advisory ([2c5a61d](https://github.com/commercefull/platform/commit/2c5a61d5610ddcdedb0840c26858fa1c4fd67189))

## [1.3.1](https://github.com/commercefull/platform/compare/v1.3.0...v1.3.1) (2026-09-29)

### Bug Fixes

- **inventory:** repair store-location create broken by uuid PK conversion ([3366711](https://github.com/commercefull/platform/commit/3366711fe6b169314df0e7f5943bc23277cd3a3b))
- **migrations:** align recommendation tables to standard, fold brandId alter ([b44bffb](https://github.com/commercefull/platform/commit/b44bffb894b612963c9d8692bf15a68938819792))
- **migrations:** attribute storeUser to identity module ([b3ea5d1](https://github.com/commercefull/platform/commit/b3ea5d1165e5c6a092a1cee877ea30996bd709a9))
- **migrations:** enforce uuid+uuidv7 PK convention on 2026+ tables ([bde5597](https://github.com/commercefull/platform/commit/bde559744a5acf3b5b45925b4f23828ba25c1073))
- **seeds:** seed pickup location after the store it references ([fb4cf27](https://github.com/commercefull/platform/commit/fb4cf27107ea3068c8192f7a69e14224f4df1f8c))
- **theme:** use UUID ids for built-in themes after uuid PK conversion ([8d6a88d](https://github.com/commercefull/platform/commit/8d6a88d10a1214068b39c0e83cdf2c99c74e9bf2))

## [1.3.0](https://github.com/commercefull/platform/compare/v1.2.2...v1.3.0) (2026-09-27)

### Features

- **recommendation:** deterministic product recommendations module ([35d075c](https://github.com/commercefull/platform/commit/35d075cb1da015cbe26c98e060b6d1d547485985))

## [1.2.2](https://github.com/commercefull/platform/compare/v1.2.1...v1.2.2) (2026-09-22)

### Performance Improvements

- index-backed product search via pg_trgm + UNION rewrite ([28f35d2](https://github.com/commercefull/platform/commit/28f35d2475b9fda85b7f551319fa77ceba326ebe))

## [1.2.1](https://github.com/commercefull/platform/compare/v1.2.0...v1.2.1) (2026-09-22)

### Bug Fixes

- exempt redis backend impls from ioredis import restriction ([cd765e9](https://github.com/commercefull/platform/commit/cd765e9416c23501a0a31ae1be8c089706bfea88))

## [1.2.0](https://github.com/commercefull/platform/compare/v1.1.0...v1.2.0) (2026-09-22)

### Features

- pluggable cache and session backends (postgres/redis) ([493b6be](https://github.com/commercefull/platform/commit/493b6be67bf4877ef55d54d183bdfd36174cef68))
- pluggable cache and session backends (postgres/redis) ([ab4cf53](https://github.com/commercefull/platform/commit/ab4cf53d0fac017e9ed8bf12c0734cd3cc7fadf5))

## [1.1.0](https://github.com/commercefull/platform/compare/v1.0.1...v1.1.0) (2026-09-21)

### Features

- centralize Express behind libs/http facade ([6db2476](https://github.com/commercefull/platform/commit/6db2476b08c3156ae05c26bf67a18406c787bf0b))

### Bug Fixes

- docs header backgroung color ([d7373a3](https://github.com/commercefull/platform/commit/d7373a3b9c5a8915201ab7ddfc91c14f5f152964))

## [1.0.1](https://github.com/commercefull/platform/compare/v1.0.0...v1.0.1) (2026-09-17)

### Bug Fixes

- add topic prefix to theme, tracking, pagebuilder, audit routers ([1ffbc2d](https://github.com/commercefull/platform/commit/1ffbc2dddf4917aef9bc2bbb144f8876757a5f85))
- ban all expect([array]).toContain patterns in ESLint ([14c2150](https://github.com/commercefull/platform/commit/14c2150645242db88478d25157818609409ff3f6))
- ban expect([array].includes(x)).toBe(true) pattern in tests ([a631af1](https://github.com/commercefull/platform/commit/a631af12709d25e2048a5ec28206c0add2a2632e))
- bump CI to Node 22 for connect-redis@10 compatibility ([667d0b1](https://github.com/commercefull/platform/commit/667d0b196616cea7b3735e6cad8ebd01d1f35996))
- CI integration tests and dependency-cruiser failures ([2eea258](https://github.com/commercefull/platform/commit/2eea25890a1fe3e04842b91741106a51df18fe90))
- correct column names in low-stock-check and table name in session-cleanup ([359eedb](https://github.com/commercefull/platform/commit/359eedb01e5190ff7969170a1c40ce8b2627f1f8))
- correct schema names, UUID validation, and duplicate-key handling ([59d245a](https://github.com/commercefull/platform/commit/59d245aea9f33d4e57482f83e3e63ed1e6daf4c8))
- enforce single HTTP status assertions in integration tests ([9b3cda3](https://github.com/commercefull/platform/commit/9b3cda358905f73f78c4b8c1acccbcb19191f0e0))
- fashion seed schema mismatches ([50a32db](https://github.com/commercefull/platform/commit/50a32db3c73213d9dcc88fe71edfa969f5cdf3f3))
- remove non-existent metadata column from fashion attributes seed ([aaf13f8](https://github.com/commercefull/platform/commit/aaf13f8511d87b4892b2a7273d36e6bcfac40c0f))
- require PostgreSQL 18 across all infrastructure ([b35412d](https://github.com/commercefull/platform/commit/b35412db921507038b4f5c8d7138810167ab82cc))
- return ISO string from unixTimestamp() for PostgreSQL timestamp columns ([2491f28](https://github.com/commercefull/platform/commit/2491f28f3a7d1a841ed219e597d71bad212b9def))
- seed supportedCurrencies array literal for PostgreSQL ([37ae55f](https://github.com/commercefull/platform/commit/37ae55f71baf05071b4496b8bdeaef6ab91b1111))
