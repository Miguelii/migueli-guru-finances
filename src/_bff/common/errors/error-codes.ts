export enum ErrorCode {
    // Auth - Session
    AUTH_SESSION_DB_CLIENT = 't5rv1k8p',
    AUTH_SESSION_GET_USER = 'y3wm7j2c',

    // Auth - Login
    AUTH_LOGIN_IS_BOT = 'b3xk7n2w',
    AUTH_LOGIN_DB_CLIENT = 'f8pm4t6j',
    AUTH_LOGIN_SIGN_IN = 'w2cs9h5v',

    // Auth - SignOut
    AUTH_SIGN_OUT_DB_CLIENT = 'j5rk8d3n',
    AUTH_SIGN_OUT_FAILED = 'n7vq2g4x',

    // Transactions
    TRANSACTIONS_DB_CLIENT = 'q7dn4x2f',
    TRANSACTIONS_GET_ALL_QUERY = 'm9kt3v6b',
    TRANSACTIONS_CREATE_QUERY = 'x8pv3k6d',
    TRANSACTIONS_UPDATE_QUERY = 'u4qn7m2s',
    TRANSACTIONS_DELETE_QUERY = 'e9wf5t3h',

    // Assets
    ASSETS_DB_CLIENT = 'd4hw6b9s',
    ASSETS_GET_ALL_QUERY = 'g9tm1f7p',
    ASSETS_UPDATE_TICKERS_IS_BOT = 'r6ym8k3t',
    ASSETS_UPDATE_TICKERS_FAILED = 'c2sn5v9h',
    ASSETS_CREATE_QUERY = 'z6kb2r8v',
    ASSETS_IMAGE_UPLOAD = 'k3fh9w4m',
    ASSETS_UPDATE_QUERY = 'p7dj2x5r',
    ASSETS_DELETE_QUERY = 'v4tm8c6q',
    ASSETS_LOGO_FETCH = 'q8xw2n5j',

    // Bank (Enable Banking)
    BANK_DB_CLIENT = 'h6tz3m9w',
    BANK_GET_QUERY = 'a8kv5r2n',
    BANK_UPDATE_QUERY = 's3jd7p4x',
    BANK_NOT_CONFIGURED = 'l9cf2w6t',
    BANK_INVALID_STATE = 'e5nq8b3k',
    BANK_NO_ACCOUNT = 'o2xr6h9d',
    BANK_AUTH_REQUEST = 'i7mw4s8f',
    BANK_SESSION_REQUEST = 'y4gb9t2p',
    BANK_BALANCES_REQUEST = 'u9hk3c7m',
    BANK_TRANSACTIONS_REQUEST = 'w6tq3d8h',
    BANK_SYNC_UNAUTHORIZED = 'n3vp8j5z',
    BANK_CONNECTION_NOT_FOUND = 'z5rc7k2v',

    // Money (categories, rules, movements)
    MONEY_DB_CLIENT = 'b4nk7w2c',
    MONEY_GET_QUERY = 'd8hr3x5m',
    MONEY_WRITE_QUERY = 'f2vt9k6p',
    MONEY_CATEGORY_NAME_TAKEN = 'g7sm4c8z',
    MONEY_CATEGORY_IN_USE = 'j3wq6n9b',
    MONEY_CATEGORY_NOT_FOUND = 'k5xd2h7r',
    MONEY_MOVEMENT_NOT_FOUND = 'm9pf8t4v',
    MONEY_RULE_PATTERN_EMPTY = 'n6cz3j5q',
    MONEY_RULE_PATTERN_TAKEN = 'p4kw7y2d',
    MONEY_RULE_NOT_FOUND = 'q8jn5b3w',

    // Portfolio snapshots
    SNAPSHOTS_DB_CLIENT = '8paaxd20',
    SNAPSHOTS_GET_QUERY = 'yrxqpoix',
    SNAPSHOTS_SOURCE_QUERY = 'looemw64',
    SNAPSHOTS_UPSERT_QUERY = '45gwksfe',
    SNAPSHOTS_DELETE_QUERY = 'gjad0v9s',

    // News
    NEWS_DB_CLIENT = 'k3xunahz',
    NEWS_GET_QUERY = 'res8myy1',

    // Cache (dev tools)
    CACHE_REVALIDATE_DEV_ONLY = 'f4rw9k2t',

    // Payslips
    PAYSLIPS_DB_CLIENT = 'l5ptiwfi',
    PAYSLIPS_GET_ALL_QUERY = '1it7lr9t',
    PAYSLIPS_CREATE_QUERY = 'gi9yywco',
    PAYSLIPS_UPDATE_QUERY = 'jxs7f9rt',
    PAYSLIPS_DELETE_QUERY = 'lhtd4lnp',
    PAYSLIPS_MONTH_TAKEN = 'pbj9t8lt',

    // Settings
    SETTINGS_DB_CLIENT = 'mw5axygw',
    SETTINGS_GET_QUERY = 'r94zmtdu',
    SETTINGS_UPDATE_QUERY = 'glchvv45',
    SETTINGS_EXPENSES_READ_QUERY = 'rmuxl0y5',
    SETTINGS_EXPENSES_WRITE_QUERY = '6n4dekj4',
    SETTINGS_EXPENSE_CATEGORY_INVALID = 'r3hv8d2k',

    // Logs
    LOGS_DB_CLIENT = 'w5fk8r2c',
    LOGS_GET_QUERY = 'j2tb6x9q',
}
