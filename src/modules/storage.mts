/*
 * This file is part of Mark My Search.
 * Copyright © 2021-present ‘ator-dev’, Mark My Search contributors.
 * Licensed under the EUPL-1.2-or-later.
 */

import { bankDefaults, type BankValues, type IConcreteBankManager } from "/dist/modules/storage/bank.mjs";
import { createBankManager } from "/dist/modules/storage/bank-manager.mjs";
import { configInitialize, configSchema, type ConfigValues, type IConcreteConfigManager } from "/dist/modules/storage/config.mjs";
import { createConfigManager, type ConfigContext } from "/dist/modules/storage/config-manager.mjs";

const bankManager: IConcreteBankManager =
	createBankManager<BankValues>(bankDefaults);

const configManager: IConcreteConfigManager =
	createConfigManager<ConfigValues<ConfigContext.SCHEMA>, ConfigValues<ConfigContext.INTERFACE>>(configSchema);

export { bankManager, configManager, configInitialize };
