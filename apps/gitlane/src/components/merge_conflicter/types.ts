export type ConflictStatus = 'unresolved' | 'ours' | 'theirs' | 'both';

export type ConflictBlock = {
    id: string;
    ours: string;
    theirs: string;
    status: ConflictStatus;
};

export type ConflictFile = {
    id: string;
    path: string;
    language: string;
    blocks: ConflictBlock[];
};
