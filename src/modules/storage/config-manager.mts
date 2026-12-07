/*
 * This file is part of Mark My Search.
 * Copyright © 2021-present ‘ator-dev’, Mark My Search contributors.
 * Licensed under the EUPL-1.2-or-later.
 */

import { assert, compatibility, type Partial2 } from "/dist/modules/common.mjs"

chrome.storage = compatibility.browser === "chromium"
	? chrome.storage
	: browser.storage as typeof chrome.storage
;

enum ConfigContext {
	SCHEMA,
	STORE,
	INTERFACE,
}

enum StoreType {
	IMMEDIATE,
	LIST,
}

type StoreImmediate<T, Context = ConfigContext.INTERFACE>
= Context extends ConfigContext.SCHEMA ? Readonly<{
	type: StoreType.IMMEDIATE
	defaultValue: T
	sync?: true
}>
: Context extends ConfigContext.STORE ? T
: T

type StoreList<T, Context = ConfigContext.INTERFACE>
= Context extends ConfigContext.SCHEMA ? Readonly<{
	type: StoreType.LIST
	baseList: Array<T>
	sync?: true
}>
: Context extends ConfigContext.STORE ? {
	userList: Array<T>,
	baseExcludeList: Array<T>,
	baseExcludeAll: boolean,
}
: StoreListInterface<T>

class StoreListInterface<T> {
	readonly baseList: Array<T>;
	userList: Array<T>;
	baseExcludeList: Array<T>;
	baseExcludeAll: boolean;

	constructor(baseList: Array<T>, userList?: Array<T>, baseExcludeList?: Array<T> | true) {
		this.baseList = baseList;
		this.userList = userList ?? [];
		if (baseExcludeList === true) {
			this.baseExcludeList = [];
			this.baseExcludeAll = true;
		} else {
			this.baseExcludeList = baseExcludeList ?? [];
			this.baseExcludeAll = false;
		}
	}

	setList(list: Array<T>, forbidBaseItems?: true): void {
		this.userList = list.filter(item => !this.baseList.includes(item));
		if (forbidBaseItems) {
			this.baseExcludeList = [];
			this.baseExcludeAll = true;
		} else {
			this.baseExcludeList = this.baseList.filter(item => !list.includes(item));
			this.baseExcludeAll = false;
		}
	}

	getList(): Array<T> {
		return this.baseList.filter(item => !this.baseExcludeList.includes(item)).concat(this.userList);
	}
}

type Store<Context = ConfigContext.INTERFACE> =
	| StoreImmediate<unknown, Context>
	| StoreList<unknown, Context>
;

type StorageAreaName = "local" | "sync"

// TODO ensure that correct call syntax is enforced even for generic use (e.g. { [configKey]: { [groupKey]: true } })
type ConfigKeyObject<ConfigInterface, ConfigK extends keyof ConfigInterface> = { [C in ConfigK]?: { [G in keyof ConfigInterface[C]]?: true } | true }

type ConfigPartial<ConfigInterface, ConfigK extends keyof ConfigInterface, KeyObject extends ConfigKeyObject<ConfigInterface, ConfigK>> = {
	[C in ConfigK]: KeyObject[C] extends Record<infer GroupK extends keyof ConfigInterface[C], true>
		? {[G in GroupK]: ConfigInterface[C][G]}
		: (KeyObject[C] extends true ? ConfigInterface[C] : never)
}

type ConfigTypesPartial<ConfigInterface, ConfigK extends keyof ConfigInterface, KeyObject extends ConfigKeyObject<ConfigInterface, ConfigK>> = {
	[C in ConfigK]: KeyObject[C] extends Array<infer GroupK extends keyof ConfigInterface[C]>
		? Record<GroupK, StoreType>
		: (KeyObject[C] extends true ? Record<keyof ConfigInterface[C], StoreType> : never)
}

interface IConfigManager<ConfigInterface extends Record<string, Record<string, Store>>> {
	set: (config: Partial<Partial2<ConfigInterface>>) => Promise<void>
	unset: <ConfigK extends keyof ConfigInterface>(keyObject: ConfigKeyObject<ConfigInterface, ConfigK> | true) => Promise<void>
	get: <K extends keyof ConfigInterface, Keys extends ConfigKeyObject<ConfigInterface, K>>(keyObject: Keys) => Promise<ConfigPartial<ConfigInterface, K, Keys>>
	getDefault: <K extends keyof ConfigInterface, Keys extends ConfigKeyObject<ConfigInterface, K>>(keyObject: Keys) => ConfigPartial<ConfigInterface, K, Keys>
	getType: <K extends keyof ConfigInterface, Keys extends ConfigKeyObject<ConfigInterface, K>>(keyObject: Keys) => ConfigTypesPartial<ConfigInterface, K, Keys>
}

function createConfigManager<
	ConfigSchema extends Record<string, Record<string, Store<ConfigContext.SCHEMA>>>,
	ConfigInterface extends Record<string, Record<string, Store<ConfigContext.INTERFACE>>>
	>(schema: ConfigSchema): IConfigManager<ConfigInterface> {
	// NOTE: Unfortunately, it seems Typescript's checking must be bypassed in this case.
	//  The class's method types are specified in a simple way that serves the implementation,
	//  while the interface's method types are specified in a way that uses generics for caller safety.
	//  Typescript deems these two sets of types to be incompatible.
	return new ConfigManager(schema) as unknown as IConfigManager<ConfigInterface>;
}

class ConfigManager {
	private schema: Record<string, Record<string, Store<ConfigContext.SCHEMA>>>;

	constructor(schema: Record<string, Record<string, Store<ConfigContext.SCHEMA>>>) {
		this.schema = schema;
	}

	async set(config: Record<string, Record<string, Store>>) {
		const storageAreaValues: Record<StorageAreaName, Record<string, unknown>> = { local: {}, sync: {} };
		for (const [ configKey, group ] of Object.entries(config)) {
			for (const [ groupKey, value ] of Object.entries(group)) {
				const valueSchema = this.schema[configKey][groupKey];
				const storageValues = valueSchema.sync ? storageAreaValues.sync : storageAreaValues.local;
				const key = configKey + "." + groupKey;
				switch (valueSchema.type) {
				case StoreType.IMMEDIATE: {
					(storageValues[key] as StoreImmediate<unknown, ConfigContext.STORE>) = value as StoreImmediate<unknown>;
					break;
				} case StoreType.LIST: {
					(storageValues[key] as StoreList<unknown, ConfigContext.STORE>) = {
						userList: (value as StoreList<unknown>).userList,
						baseExcludeList: (value as StoreList<unknown>).baseExcludeList,
						baseExcludeAll: (value as StoreList<unknown>).baseExcludeAll,
					};
					break;
				}}
			}
		}
		const storagePromises = [
			chrome.storage.local.set(storageAreaValues.local),
			chrome.storage.sync.set(storageAreaValues.sync),
		];
		for (const promise of storagePromises) await promise;
	}

	async unset(keyObject: true | Record<string, true | Record<string, true>>) {
		const storageAreaKeys: Record<StorageAreaName, Array<string>> = { local: [], sync: [] };
		const keyObjectEntries = (typeof keyObject === "object"
			? Object.entries(keyObject)
			: Object.keys(this.schema).map(key => [ key, true ])) as Array<[ string, true | Array<string> ]>;
		for (const [ configKey, groupInfo ] of keyObjectEntries) {
			const groupKeys = typeof groupInfo === "object" ? groupInfo : Object.keys(this.schema[configKey]);
			for (const groupKey of groupKeys) {
				const valueSchema = this.schema[configKey][groupKey];
				const storageKeys = valueSchema.sync ? storageAreaKeys.sync : storageAreaKeys.local;
				storageKeys.push(configKey + "." + groupKey);
			}
		}
		const storagePromises = [
			chrome.storage.local.remove(storageAreaKeys.local),
			chrome.storage.sync.remove(storageAreaKeys.sync),
		];
		for (const promise of storagePromises) await promise;
	}

	async get(keyObject: true | Record<string, true | Record<string, true>>) {
		return new Promise<Record<string, Record<string, Store>>>(resolve => {
			let pendingCount = 0;
			const config: Record<string, Record<string, Store>> = {};
			const storageAreaKeys: Record<StorageAreaName, Array<string>> = { local: [], sync: [] };
			const keyObjectEntries = Object.entries(keyObject) as Array<[ string, Record<string, true> | true ]>;
			for (const [ configKey, groupInfo ] of keyObjectEntries) {
				const groupKeys = typeof groupInfo === "object" ? Object.keys(groupInfo) : Object.keys(this.schema[configKey]);
				for (const groupKey of groupKeys) {
					const valueSchema = this.schema[configKey][groupKey];
					storageAreaKeys[valueSchema.sync ? "sync" : "local"].push(configKey + "." + groupKey);
				}
			}
			const storageAreaPromises: Record<StorageAreaName, Promise<Record<string, unknown>>> = {
				local: chrome.storage.local.get(storageAreaKeys.local).catch(reason => {
					assert(false, "config keys returning default values", "storage get failed", { keys: storageAreaKeys.local, reason });
					return {};
				}),
				sync: chrome.storage.sync.get(storageAreaKeys.sync).catch(reason => {
					assert(false, "config keys returning default values", "storage get failed", { keys: storageAreaKeys.sync, reason });
					return {};
				}),
			};
			for (const [ configKey, groupInfo ] of keyObjectEntries) {
				const groupKeys = typeof groupInfo === "object" ? Object.keys(groupInfo) : Object.keys(this.schema[configKey]);
				groupKeys.forEach(async groupKey => {
					pendingCount++;
					config[configKey] ??= {};
					const key = configKey + "." + groupKey;
					const valueSchema = this.schema[configKey][groupKey];
					const value = (await (valueSchema.sync ? storageAreaPromises.sync : storageAreaPromises.local))[key];
					switch (valueSchema.type) {
					case StoreType.IMMEDIATE: {
						if (value !== undefined
							&& assert(typeof value === typeof valueSchema.defaultValue,
								"config key returning default value", "value has wrong type", { key, value })
						) {
							(config[configKey] as Record<string, StoreImmediate<unknown>>)[groupKey] = value as StoreImmediate<unknown>;
						} else {
							(config[configKey] as Record<string, StoreImmediate<unknown>>)[groupKey] = valueSchema.defaultValue;
						}
						break;
					} case StoreType.LIST: {
						if (value !== undefined
							&& assert(typeof value === "object" && (value as StoreList<unknown>).userList,
								"config key returning default value", "list value has poor shape", { key, value })
						) {
							(config[configKey] as Record<string, StoreList<unknown>>)[groupKey] = new StoreListInterface(
								valueSchema.baseList,
								(value as StoreList<unknown>).userList,
								((value as StoreList<unknown>).baseExcludeAll || (value as StoreList<unknown>).baseExcludeList) ?? [],
							);
						} else {
							(config[configKey] as Record<string, StoreList<unknown>>)[groupKey] = new StoreListInterface(valueSchema.baseList);
						}
						break;
					}}
					pendingCount--;
					if (pendingCount === 0) resolve(config);
				});
			}
		});
	}

	getDefault(keyObject: true | Record<string, true | Record<string, true>>): Record<string, Record<string, Store>> {
		const config: Record<string, Record<string, Store>> = {};
		const keyObjectEntries = Object.entries(keyObject) as Array<[ string, Record<string, true> | true ]>;
		for (const [ configKey, groupInfo ] of keyObjectEntries) {
			config[configKey] = {};
			const groupKeys = typeof groupInfo === "object" ? Object.keys(groupInfo) : Object.keys(this.schema[configKey]);
			for (const groupKey of groupKeys) {
				const valueSchema = this.schema[configKey][groupKey];
				switch (valueSchema.type) {
				case StoreType.IMMEDIATE: {
					config[configKey][groupKey] = valueSchema.defaultValue;
					break;
				} case StoreType.LIST: {
					config[configKey][groupKey] = new StoreListInterface(valueSchema.baseList);
					break;
				}}
			}
		}
		return config;
	}

	getType(keyObject: true | Record<string, true | Record<string, true>>): Record<string, Record<string, Store>> {
		const configTypes: Record<string, Record<string, Store>> = {};
		const keyObjectEntries = Object.entries(keyObject) as Array<[ string, Record<string, true> | true ]>;
		for (const [ configKey, groupInfo ] of keyObjectEntries) {
			configTypes[configKey] = {};
			const groupKeys = typeof groupInfo === "object" ? Object.keys(groupInfo) : Object.keys(this.schema[configKey]);
			for (const groupKey of groupKeys) {
				const valueSchema = this.schema[configKey][groupKey];
				configTypes[configKey][groupKey] = valueSchema.type;
			}
		}
		return configTypes;
	}
}

export type { IConfigManager, StoreImmediate, StoreList, StorageAreaName }
export { createConfigManager, ConfigContext, StoreType }
