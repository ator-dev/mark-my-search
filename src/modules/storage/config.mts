/*
 * This file is part of Mark My Search.
 * Copyright © 2021-present ‘ator-dev’, Mark My Search contributors.
 * Licensed under the EUPL-1.2-or-later.
 */

import {
	createConfigManager, ConfigContext, StoreType, type IConfigManager, type StorageAreaName, type StoreImmediate, type StoreList
} from "/dist/modules/storage/config-manager.mjs";
import type { Partial2 } from "/dist/modules/common.mjs";
import { log, assert } from "/dist/modules/common.mjs";

type ConfigBarControlsShown<Context = ConfigContext.INTERFACE> = {
	toggleBarCollapsed: StoreImmediate<boolean, Context>
	disableTabResearch: StoreImmediate<boolean, Context>
	performSearch: StoreImmediate<boolean, Context>
	toggleHighlights: StoreImmediate<boolean, Context>
	appendTerm: StoreImmediate<boolean, Context>
	replaceTerms: StoreImmediate<boolean, Context>
}
type ConfigBarLook<Context = ConfigContext.INTERFACE> = {
	showEditIcon: StoreImmediate<boolean, Context>
	showRevealIcon: StoreImmediate<boolean, Context>
	fontSize: StoreImmediate<string, Context>
	opacityControl: StoreImmediate<number, Context>
	opacityTerm: StoreImmediate<number, Context>
	borderRadius: StoreImmediate<string, Context>
}
type ConfigHighlightLook<Context = ConfigContext.INTERFACE> = {
	hues: StoreImmediate<Array<number>, Context>
}
type ConfigHighlighter<Context = ConfigContext.INTERFACE> = {
	engine: StoreImmediate<StoredEngine, Context>
	paintEngine: StoreImmediate<StoredPaintEngineConfig, Context>
}
type ConfigURLFilters<Context = ConfigContext.INTERFACE> = {
	noPageModify: StoreImmediate<StoredURLFilter, Context>
	noHighlight: StoreImmediate<StoredURLFilter, Context>
	nonSearch: StoreImmediate<StoredURLFilter, Context>
}

type ConfigValues<Context = ConfigContext.INTERFACE> = {
	theme: {
		edition: StoreImmediate<ThemeEdition, Context>
		variant: StoreImmediate<ThemeVariant, Context>
		hue: StoreImmediate<number, Context>
		contrast: StoreImmediate<number, Context>
		lightness: StoreImmediate<number, Context>
		saturation: StoreImmediate<number, Context>
		fontScale: StoreImmediate<number, Context>
	}
	researchRecordOptions: {
		restoreLastInTab: StoreImmediate<boolean, Context>
	}
	autoFindOptions: {
		enabled: StoreImmediate<boolean, Context>
		stoplist: StoreList<string, Context>
		searchParams: StoreList<string, Context>
	}
	matchModeDefaults: Record<keyof StoredMatchMode, StoreImmediate<boolean, Context>>
	showHighlights: {
		default: StoreImmediate<boolean, Context>
		overrideSearchPages: StoreImmediate<boolean, Context>
		overrideResearchPages: StoreImmediate<boolean, Context>
	}
	barCollapse: {
		fromSearch: StoreImmediate<boolean, Context>
		fromTermListAuto: StoreImmediate<boolean, Context>
	}
	barControlsShown: ConfigBarControlsShown<Context>
	barLook: ConfigBarLook<Context>
	highlightLook: ConfigHighlightLook<Context>
	highlighter: ConfigHighlighter<Context>
	urlFilters: ConfigURLFilters<Context>
	termListOptions: {
		termLists: StoreImmediate<Array<StoredTermList>, Context>
	}
}

type ConfigKey = keyof ConfigValues

type StoredTermList = {
	name: string
	terms: ReadonlyArray<StoredMatchTerm>
	urlFilter: StoredURLFilter
}

type StoredMatchTerm = {
	phrase: string
	matchMode: StoredMatchMode
}

type StoredMatchMode = {
	regex: boolean
	case: boolean
	stem: boolean
	whole: boolean
	diacritics: boolean
}

type StoredURLFilter = Array<{
	hostname: string,
	pathname: string,
}>

type StoredEngine =
	| "ELEMENT"
	| "PAINT"
	| "HIGHLIGHT"
;

type StoredPaintEngineConfig = {
	method: StoredPaintEngineMethod
}

type StoredPaintEngineMethod =
	| "paint"
	| "element"
	| "url"
;

enum ThemeEdition {
	CLASSIC = "classic",
}

enum ThemeVariant {
	DARK = "dark",
	LIGHT = "light",
	AUTO = "auto",
}

/**
 * The default options to be used for items missing from storage, or to which items may be reset.
 * Set to sensible values for a generic first-time user of the extension.
 */
const configSchema: ConfigValues<ConfigContext.SCHEMA> = {
	theme: {
		edition: {
			type: StoreType.IMMEDIATE,
			defaultValue: ThemeEdition.CLASSIC,
		},
		variant: {
			type: StoreType.IMMEDIATE,
			defaultValue: ThemeVariant.DARK,
		},
		hue: {
			type: StoreType.IMMEDIATE,
			defaultValue: 284,
		},
		contrast: {
			type: StoreType.IMMEDIATE,
			defaultValue: 1,
		},
		lightness: {
			type: StoreType.IMMEDIATE,
			defaultValue: 1,
		},
		saturation: {
			type: StoreType.IMMEDIATE,
			defaultValue: 1,
		},
		fontScale: {
			type: StoreType.IMMEDIATE,
			defaultValue: 1,
		},
	},
	researchRecordOptions: {
		restoreLastInTab: {
			type: StoreType.IMMEDIATE,
			defaultValue: true,
		},
	},
	autoFindOptions: {
		enabled: {
			type: StoreType.IMMEDIATE,
			defaultValue: true,
		},
		// TODO allow specifying mappings of params to URL filters and whether the filter should be inverted?
		searchParams: {
			type: StoreType.LIST,
			baseList: [ // Order of specificity, as only the first match will be used.
				"search_terms", "search_term", "searchTerms", "searchTerm",
				"search_query", "searchQuery",
				"search",
				"query",
				"phrase",
				"keywords", "keyword",
				"terms", "term",
				"text",
				// Short forms:
				"s", "q", "p", "k",
				// Special cases:
				"_nkw", // eBay
				"wd", // Baidu
			],
			sync: true,
		},
		stoplist: {
			type: StoreType.LIST,
			baseList: [
				"i", "a", "an", "and", "or", "not", "the", "that", "there", "where", "which", "to", "do", "of", "in", "on", "at", "too",
				"if", "for", "while", "is", "as", "isn't", "are", "aren't", "can", "can't", "how", "vs",
				"them", "their", "theirs", "her", "hers", "him", "his", "it", "its", "me", "my", "one", "one's", "you", "your", "yours",
			],
			sync: true,
		},
	},
	matchModeDefaults: {
		regex: {
			type: StoreType.IMMEDIATE,
			defaultValue: false,
		},
		case: {
			type: StoreType.IMMEDIATE,
			defaultValue: false,
		},
		stem: {
			type: StoreType.IMMEDIATE,
			defaultValue: true,
		},
		whole: {
			type: StoreType.IMMEDIATE,
			defaultValue: false,
		},
		diacritics: {
			type: StoreType.IMMEDIATE,
			defaultValue: true,
		},
	},
	showHighlights: {
		default: {
			type: StoreType.IMMEDIATE,
			defaultValue: true,
			sync: true,
		},
		overrideSearchPages: {
			type: StoreType.IMMEDIATE,
			defaultValue: false,
			sync: true,
		},
		overrideResearchPages: {
			type: StoreType.IMMEDIATE,
			defaultValue: false,
			sync: true,
		},
	},
	barCollapse: {
		fromSearch: {
			type: StoreType.IMMEDIATE,
			defaultValue: false,
			sync: true,
		},
		fromTermListAuto: {
			type: StoreType.IMMEDIATE,
			defaultValue: false,
			sync: true,
		},
	},
	barControlsShown: {
		toggleBarCollapsed: {
			type: StoreType.IMMEDIATE,
			defaultValue: true,
			sync: true,
		},
		disableTabResearch: {
			type: StoreType.IMMEDIATE,
			defaultValue: true,
			sync: true,
		},
		performSearch: {
			type: StoreType.IMMEDIATE,
			defaultValue: false,
			sync: true,
		},
		toggleHighlights: {
			type: StoreType.IMMEDIATE,
			defaultValue: true,
			sync: true,
		},
		appendTerm: {
			type: StoreType.IMMEDIATE,
			defaultValue: true,
			sync: true,
		},
		replaceTerms: {
			type: StoreType.IMMEDIATE,
			defaultValue: true,
			sync: true,
		},
	},
	barLook: {
		showEditIcon: {
			type: StoreType.IMMEDIATE,
			defaultValue: true,
			sync: true,
		},
		showRevealIcon: {
			type: StoreType.IMMEDIATE,
			defaultValue: true,
			sync: true,
		},
		fontSize: {
			type: StoreType.IMMEDIATE,
			defaultValue: "14.6px",
			sync: true,
		},
		opacityControl: {
			type: StoreType.IMMEDIATE,
			defaultValue: 0.8,
			sync: true,
		},
		opacityTerm: {
			type: StoreType.IMMEDIATE,
			defaultValue: 0.86,
			sync: true,
		},
		borderRadius: {
			type: StoreType.IMMEDIATE,
			defaultValue: "4px",
			sync: true,
		},
	},
	highlightLook: {
		hues: {
			type: StoreType.IMMEDIATE,
			defaultValue: [ 300, 60, 110, 220, 30, 190, 0 ],
			sync: true,
		},
	},
	highlighter: {
		engine: {
			type: StoreType.IMMEDIATE,
			defaultValue: "ELEMENT",
		},
		paintEngine: {
			type: StoreType.IMMEDIATE,
			defaultValue: {
				method: "paint",
			},
		},
	},
	urlFilters: {
		noPageModify: {
			type: StoreType.IMMEDIATE,
			defaultValue: [],
			sync: true,
		},
		noHighlight: {
			type: StoreType.IMMEDIATE,
			defaultValue: [],
			sync: true,
		},
		nonSearch: {
			type: StoreType.IMMEDIATE,
			defaultValue: [],
			sync: true,
		},
	},
	termListOptions: {
		termLists: {
			type: StoreType.IMMEDIATE,
			defaultValue: [],
			sync: true,
		},
	},
};

interface IConcreteConfigManager extends IConfigManager<ConfigValues<ConfigContext.INTERFACE>> { }

/*
 * Gets an object of key-value pairs corresponding to a set of keys in the given area of storage.
 * Storage may be fetched asynchronously or immediately retrieved from a cache.
 * @param area The name of the storage area from which to retrieve values.
 * @param keys The keys corresponding to the entries to retrieve.
 * @returns A promise resolving to an object of storage entries.
 */
//

const SCHEMA_VERSION = 2;

// DO NOT EDIT EXISTING ENTRIES.
const KEYS = {
	special: {
		/** Since 2.0.0 */
		schemaVersion: "_schemaVersion",
		/** Since 2.0.0 */
		old_contents: "_old_contents",
		/** Since 2.0.0 */
		old_timestamp: "_old_timestamp",
	} as const,

	reserved: {
	} as const,

	reservedFor: {
		local: {
			/** Since 1.x */
			schemaVersion1: "persistResearchInstances",
		} as const,

		sync: {
			/** Since 1.x */
			schemaVersion1: "highlightMethod",
		} as const,
	} as const,
} as const;

const SPECIAL_KEYS_SET: ReadonlySet<string> = new Set(Object.values(KEYS.special));

type StorageKey = string
type StorageObject = Record<StorageKey, unknown>

const migrationsForConfigManager: (configManager: IConcreteConfigManager) => Record<number, Record<number, (storage: StorageObject, areaName: StorageAreaName) => StorageObject>> = configManager => ({
	1: {
		2: (old, areaName) => {
			// TODO initialize with all top-level keys and use only Partial2
			const config: Partial<Partial2<ConfigValues>> = {};
			switch (areaName) {
			case "local": {
				config.autoFindOptions ??= {};
				config.autoFindOptions.enabled = old.enabled as boolean;
				config.researchRecordOptions ??= {};
				config.researchRecordOptions.restoreLastInTab = old.persistResearchInstances as boolean;
				return config;
			} case "sync": {
				if (old.highlightMethod && typeof old.highlightMethod === "object") {
					const oldHighlightMethodConfig = old.highlightMethod as Partial<{
						hues: Array<number>
						paintReplaceByClassic: boolean
						paintUseExperimental: boolean
					}>
					config.highlightLook ??= {};
					config.highlightLook.hues = oldHighlightMethodConfig.hues;
					config.highlighter ??= {};
					config.highlighter.engine = oldHighlightMethodConfig.paintReplaceByClassic !== false ? "ELEMENT" : "PAINT";
					config.highlighter.paintEngine = {
						method: oldHighlightMethodConfig.paintUseExperimental === true
							? (globalThis.browser ? "element" : "paint")
							: "url",
					};
				}
				config.urlFilters = old.urlFilters as Partial<ConfigURLFilters>;
				if (old.autoFindOptions && typeof old.autoFindOptions === "object") {
					const oldAutoFindOptionsConfig = old.autoFindOptions as Partial<{
						searchParams: Array<string>
						stoplist: Array<string>
					}>
					config.autoFindOptions ??= {};
					const searchParams = configManager.getDefault({ autoFindOptions: { searchParams: true } }).autoFindOptions.searchParams;
					searchParams.setList(oldAutoFindOptionsConfig.searchParams ?? []);
					config.autoFindOptions.searchParams = searchParams;
					const stoplist = configManager.getDefault({ autoFindOptions: { stoplist: true } }).autoFindOptions.stoplist;
					stoplist.setList(oldAutoFindOptionsConfig.stoplist ?? []);
					config.autoFindOptions.stoplist = stoplist;
				}
				if (old.matchModeDefaults) {
					const matchMode = Object.assign({}, old.matchModeDefaults as StoredMatchMode);
					matchMode.diacritics = !matchMode.diacritics;
					config.matchModeDefaults = matchMode;
				}
				config.showHighlights = old.showHighlights as ConfigValues["showHighlights"];
				config.barCollapse = old.barCollapse as ConfigValues["barCollapse"];
				config.barControlsShown = old.barControlsShown as ConfigBarControlsShown;
				config.barLook = old.barLook as ConfigBarLook;
				if (old.termLists) {
					config.termListOptions ??= {};
					config.termListOptions.termLists = old.termLists as Array<StoredTermList>;
				}
				return config;
			}}
		},
	},
});

//const findMigrationPath = (fromVersion: number, toVersion: number) => {
//};

const storageResetArea = async (
	areaName: StorageAreaName,
	reason: string,
	initialWarning?: boolean,
): Promise<StorageObject> => {
	if (initialWarning) {
		assert(false, "storage-initialize (single-area) reset begin", reason, { areaName });
	} else {
		log("storage-initialize (single-area) reset begin", reason, { areaName });
	}
	const storageArea: chrome.storage.StorageArea = chrome.storage[areaName];
	const storage = await storageArea.get();
	await storageArea.set({
		[KEYS.special.schemaVersion]: SCHEMA_VERSION,
		[KEYS.special.old_contents]: Object.fromEntries(Object.entries(storage).map(
			([ key, value ]) => [ key, key === KEYS.special.old_contents ? null : value ]
		)),
		[KEYS.special.old_timestamp]: Date.now(),
	});
	log("storage-initialize (single-area) reset complete", "old contents have been moved and the area has been prepared",
		{ areaName, schemaVersion: SCHEMA_VERSION, specialKeys: Object.values(KEYS.special) }
	);
	return storage;
};

const storageCleanAreaOf = async (areaName: StorageAreaName, keysToRemove: Array<StorageKey>) => {
	log("storage-initialize (single-area) cleanup begin", "", { areaName });
	const storageArea: chrome.storage.StorageArea = chrome.storage[areaName];
	await storageArea.remove(keysToRemove.filter(key => !SPECIAL_KEYS_SET.has(key)));
	log("storage-initialize (single-area) cleanup complete", "", { areaName });
};

const storageMigrateArea = async (areaName: StorageAreaName, schemaVersion: number) => {
	log("storage-initialize (single-area) migration begin", "", { areaName });
	const storage = await storageResetArea(areaName, "reset required before migration");
	await storageCleanAreaOf(areaName, Object.keys(storage));
	const config = migrations[schemaVersion][SCHEMA_VERSION](storage, areaName);
	await configManager.set(config);
	log("storage-initialize (single-area) migration complete", "old contents have been migrated",
		{ areaName, schemaVersion: SCHEMA_VERSION, specialKeys: Object.values(KEYS.special) }
	);
};

const storageInitializeArea = async (areaName: StorageAreaName) => {
	const storageArea: chrome.storage.StorageArea = chrome.storage[areaName];
	const version1Key = KEYS.reservedFor[areaName].schemaVersion1;
	const storageSpecial = await storageArea.get([ "schemaVersion", KEYS.special.schemaVersion ]);
	// eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
	const versionValue = storageSpecial[KEYS.special.schemaVersion] ?? (storageSpecial[version1Key] ? 1 : undefined);
	const schemaVersion = (typeof versionValue === "number") ? versionValue : 0;
	if (schemaVersion === SCHEMA_VERSION) {
		log("storage-initialize (single-area) complete with no changes", "schema version matches", { areaName, schemaVersion });
		return;
	}
	assert(false, "storage-initialize (single-area) migration needed", "detected schema version does not match current",
		{ areaName, detectedVersion: schemaVersion, SCHEMA_VERSION });
	// Currently, only supports single-step migrations.
	if (migrations[schemaVersion] && migrations[schemaVersion][SCHEMA_VERSION]) {
		await storageMigrateArea(areaName, schemaVersion);
	} else {
		const storage = await storageResetArea(areaName, "no appropriate migration found", true);
		storageCleanAreaOf(areaName, Object.keys(storage));
	}
	log("storage-initialize (single-area) complete", "", { areaName });
};

const configInitialize = async () => {
	log("storage-initialize begin", "", { areaNames: [ "local", "sync" ] });
	const localPromise = storageInitializeArea("local");
	const syncPromise = storageInitializeArea("sync");
	await localPromise;
	await syncPromise;
};

export type {
	Store, StoreImmediate, StoreList, StoreListInterface,
	ConfigValues, ConfigKey, IConcreteConfigManager,
};
export {
	StoreType,
	configSchema,
	configInitialize,
};
