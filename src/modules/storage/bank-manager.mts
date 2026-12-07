/*
 * This file is part of Mark My Search.
 * Copyright © 2021-present ‘ator-dev’, Mark My Search contributors.
 * Licensed under the EUPL-1.2-or-later.
 */

import { compatibility } from "/dist/modules/common.mjs";

chrome.storage = compatibility.browser === "chromium"
	? chrome.storage
	: browser.storage as typeof chrome.storage
;

interface IBankManager<BankValues extends Record<string, unknown>> {
	set: (bank: Partial<BankValues>) => Promise<void>
	get: <T extends keyof BankValues & string>(keys: Array<T>) => Promise<{ [P in T]: BankValues[P] }>
}

function createBankManager<BankValues extends Record<string, unknown>>(defaults: BankValues): IBankManager<BankValues> {
	return new BankManager(defaults);
}

class BankManager {
	private static instantiated = false;

	/**
	 * The working cache of items retrieved from the volatile bank since the last background startup.
	 */
	private cache: Record<string, unknown> = {};
	private defaults: Record<string, unknown>;

	constructor(defaults: Record<string, unknown>) {
		if (BankManager.instantiated) {
			throw new Error(""); // TODO
		}
		BankManager.instantiated = true;

		this.defaults = defaults;

		if (chrome.storage.session) chrome.storage.session.onChanged.addListener(changes => {
			// TODO check that the change was not initiated from the same script?
			for (const [ key, value ] of Object.entries(changes)) {
				this.cache[key] = value.newValue;
			}
		});
	}

	async set(bank: Record<string, unknown>) {
		Object.entries(bank).forEach(([ key, value ]) => {
			this.cache[key] = value;
		});
		await chrome.storage.session.set(bank);
	}

	async get(keys: Array<string>): Promise<Record<string, unknown>> {
		// TODO investigate flattening storage of research instances (one level)
		const bank: Record<string, unknown> = {};
		const keysToGet = keys.filter(key => {
			if (this.cache[key] !== undefined) {
				bank[key] = this.cache[key];
				return false;
			}
			return true;
		});
		await chrome.storage.session.get(keysToGet).then(store => {
			for (const key of keysToGet) {
				this.cache[key] = store[key] ?? Object.assign({}, this.defaults[key]);
				bank[key] = this.cache[key];
			}
		});
		return bank;
	}
}

export type { IBankManager }
export { createBankManager }
