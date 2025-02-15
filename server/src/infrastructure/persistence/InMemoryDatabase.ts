interface FilterOperators {
  $gte?: any;
  $lte?: any;
  $gt?: any;
  $lt?: any;
}

type FilterValue = string | number | Date | FilterOperators;

interface Filters {
  [key: string]: FilterValue;
}

export class InMemoryDatabase {
  private static instance: InMemoryDatabase;
  private data: Map<string, Map<string, any>>;

  private constructor() {
    this.data = new Map();
    this.data.set('sessions', new Map());
    this.data.set('messages', new Map());
  }

  public static getInstance(): InMemoryDatabase {
    if (!InMemoryDatabase.instance) {
      InMemoryDatabase.instance = new InMemoryDatabase();
    }
    return InMemoryDatabase.instance;
  }

  public async save(collection: string, id: string, data: any): Promise<boolean> {
    const store = this.data.get(collection);
    if (!store) {
      return false;
    }
    store.set(id, { ...data });
    console.log(`Saving to ${collection}:`, data);
    return true;
  }

  public async findOne(collection: string, id: string): Promise<any | null> {
    const store = this.data.get(collection);
    if (!store) {
      return null;
    }
    console.log(`Finding one in ${collection}:`, id);
    return store.get(id) || null;
  }

  public async find(collection: string, filters: Filters = {}): Promise<any[]> {
    const store = this.data.get(collection);
    if (!store) {
      return [];
    }
    console.log(`Finding in ${collection} with filters:`, filters);
    
    return Array.from(store.values()).filter(item => {
      return Object.entries(filters).every(([key, value]) => {
        if (typeof value === 'object' && value !== null) {
          const ops = value as FilterOperators;
          if (ops.$gte !== undefined) {
            return item[key] >= ops.$gte;
          }
          if (ops.$lte !== undefined) {
            return item[key] <= ops.$lte;
          }
          if (ops.$gt !== undefined) {
            return item[key] > ops.$gt;
          }
          if (ops.$lt !== undefined) {
            return item[key] < ops.$lt;
          }
        }
        return item[key] === value;
      });
    });
  }

  public async delete(collection: string, id: string): Promise<boolean> {
    const store = this.data.get(collection);
    if (!store) {
      return false;
    }
    console.log(`Deleting from ${collection}:`, id);
    return store.delete(id);
  }

  public async count(collection: string, filters: Filters = {}): Promise<number> {
    const results = await this.find(collection, filters);
    return results.length;
  }

  public async exists(collection: string, id: string): Promise<boolean> {
    const store = this.data.get(collection);
    if (!store) {
      return false;
    }
    console.log(`Checking existence in ${collection}:`, id);
    return store.has(id);
  }

  // For testing and debugging
  public clear(): void {
    this.data.get('sessions')?.clear();
    this.data.get('messages')?.clear();
  }
}
