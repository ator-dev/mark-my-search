/*
 * This file is part of Mark My Search.
 * Copyright © 2021-present ‘ator-dev’, Mark My Search contributors.
 * Licensed under the EUPL-1.2-or-later.
 */

import type { IBankManager } from "/dist/modules/storage/bank-manager.mjs"

type BankedSearchSite = {
	hostname: string
} & (
	{
		pathname: [ string, string ]
	} | {
		param: string
	}
)

type BankedResearchRecord = {
	terms: ReadonlyArray<BankedMatchTerm>
	highlightsShown: boolean
	barCollapsed: boolean
	active: boolean
}

type BankedMatchTerm = {
	phrase: string
	matchMode: BankedMatchMode
}

type BankedMatchMode = {
	regex: boolean
	case: boolean
	stem: boolean
	whole: boolean
	diacritics: boolean
}

type BankValues = {
	researchRecords: Record<number, BankedResearchRecord>
	searchSites: Record<string, BankedSearchSite>
}

const bankDefaults: BankValues = {
	researchRecords: [],
	searchSites: {},
}

interface IConcreteBankManager extends IBankManager<BankValues> { }

export type { BankValues, IConcreteBankManager };
export { bankDefaults };
