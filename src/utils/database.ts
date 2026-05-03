import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { PatientProfile, DialysisSession } from '../types';
import { INDEXEDDB_CONFIG } from './constants';

interface KidneyFlowDB extends DBSchema {
  patients: {
    key: number;
    value: PatientProfile;
    indexes: { 'by-name': string };
  };
  sessions: {
    key: number;
    value: DialysisSession;
    indexes: { 'by-patient-id': number; 'by-start-time': number };
  };
}

export class DatabaseService {
  private db: IDBPDatabase<KidneyFlowDB> | null = null;
  private dbName: string;
  private dbVersion: number;

  constructor(dbName: string = INDEXEDDB_CONFIG.dbName, dbVersion: number = INDEXEDDB_CONFIG.dbVersion) {
    this.dbName = dbName;
    this.dbVersion = dbVersion;
  }

  async init(): Promise<void> {
    this.db = await openDB<KidneyFlowDB>(this.dbName, this.dbVersion, {
      upgrade(db, _oldVersion, _newVersion, _transaction) {
        if (!db.objectStoreNames.contains('patients')) {
          const patientStore = db.createObjectStore('patients', {
            keyPath: 'id',
            autoIncrement: true
          });
          patientStore.createIndex('by-name', 'name', { unique: false });
        }

        if (!db.objectStoreNames.contains('sessions')) {
          const sessionStore = db.createObjectStore('sessions', {
            keyPath: 'id',
            autoIncrement: true
          });
          sessionStore.createIndex('by-patient-id', 'patientId', { unique: false });
          sessionStore.createIndex('by-start-time', 'startTime', { unique: false });
        }
      }
    });
  }

  private ensureDB(): IDBPDatabase<KidneyFlowDB> {
    if (!this.db) {
      throw new Error('Database not initialized. Call init() first.');
    }
    return this.db;
  }

  async createPatient(patient: Omit<PatientProfile, 'id' | 'createdAt' | 'updatedAt'>): Promise<PatientProfile> {
    const db = this.ensureDB();
    const now = Date.now();
    const newPatient: PatientProfile = {
      ...patient,
      createdAt: now,
      updatedAt: now
    };
    
    const id = await db.add('patients', newPatient);
    return { ...newPatient, id: id as number };
  }

  async getPatient(id: number): Promise<PatientProfile | undefined> {
    const db = this.ensureDB();
    return await db.get('patients', id);
  }

  async getAllPatients(): Promise<PatientProfile[]> {
    const db = this.ensureDB();
    return await db.getAll('patients');
  }

  async updatePatient(patient: PatientProfile): Promise<number> {
    const db = this.ensureDB();
    const updatedPatient = {
      ...patient,
      updatedAt: Date.now()
    };
    return await db.put('patients', updatedPatient);
  }

  async deletePatient(id: number): Promise<void> {
    const db = this.ensureDB();
    await db.delete('patients', id);
  }

  async createSession(session: Omit<DialysisSession, 'id'>): Promise<DialysisSession> {
    const db = this.ensureDB();
    const id = await db.add('sessions', session);
    return { ...session, id: id as number };
  }

  async getSession(id: number): Promise<DialysisSession | undefined> {
    const db = this.ensureDB();
    return await db.get('sessions', id);
  }

  async getSessionsByPatientId(patientId: number): Promise<DialysisSession[]> {
    const db = this.ensureDB();
    const index = db.transaction('sessions').store.index('by-patient-id');
    return await index.getAll(IDBKeyRange.only(patientId));
  }

  async getRecentSessions(limit: number = 10): Promise<DialysisSession[]> {
    const db = this.ensureDB();
    const index = db.transaction('sessions').store.index('by-start-time');
    const sessions: DialysisSession[] = [];
    
    let cursor = await index.openCursor(null, 'prev');
    let count = 0;
    
    while (cursor && count < limit) {
      sessions.push(cursor.value);
      cursor = await cursor.continue();
      count++;
    }
    
    return sessions;
  }

  async updateSession(session: DialysisSession): Promise<number> {
    const db = this.ensureDB();
    return await db.put('sessions', session);
  }

  async deleteSession(id: number): Promise<void> {
    const db = this.ensureDB();
    await db.delete('sessions', id);
  }

  async getPatientSessionsWithStats(patientId: number): Promise<{
    sessions: DialysisSession[];
    totalSessions: number;
    avgUreaReduction: number;
    totalUltrafiltration: number;
  }> {
    const sessions = await this.getSessionsByPatientId(patientId);
    
    const totalSessions = sessions.length;
    let totalURR = 0;
    let totalUF = 0;
    let completedSessions = 0;
    
    for (const session of sessions) {
      if (session.status === 'completed' && session.ureaTrend.length > 1) {
        const firstUrea = session.ureaTrend[0].bloodUrea;
        const lastUrea = session.ureaTrend[session.ureaTrend.length - 1].bloodUrea;
        const urr = ((firstUrea - lastUrea) / firstUrea) * 100;
        totalURR += urr;
        completedSessions++;
      }
      
      if (session.ultrafiltrationLog.length > 0) {
        const lastUF = session.ultrafiltrationLog[session.ultrafiltrationLog.length - 1];
        totalUF += lastUF.currentUltrafiltration;
      }
    }
    
    return {
      sessions,
      totalSessions,
      avgUreaReduction: completedSessions > 0 ? totalURR / completedSessions : 0,
      totalUltrafiltration: totalUF
    };
  }

  close(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }
}

export default DatabaseService;
