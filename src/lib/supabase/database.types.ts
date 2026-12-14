
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "animal_categories": {
                  Row: {
                    "active": boolean,"code": string,"created_at": string,"created_by": string | null,"deleted_at": string | null,"id": string,"name": string,"row_version": number,"sex": string | null,"sort_order": number,"sync_updated_at": string,"tenant_id": string | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"code": string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"id"?: string,"name": string,"row_version"?: number,"sex"?: string | null,"sort_order"?: number,"sync_updated_at"?: string,"tenant_id"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"code"?: string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"id"?: string,"name"?: string,"row_version"?: number,"sex"?: string | null,"sort_order"?: number,"sync_updated_at"?: string,"tenant_id"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "animal_categories_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"animal_exits": {
                  Row: {
                    "animal_id": string,"batch_id": string | null,"cause": string | null,"client_request_id": string | null,"created_at": string,"created_by": string | null,"deleted_at": string | null,"destination": string | null,"exit_date": string,"exit_type": string,"farm_id": string,"id": string,"lot_id": string | null,"notes": string | null,"previous_status": string,"row_version": number,"sync_updated_at": string,"tenant_id": string,"updated_at": string,"updated_by": string | null,"weight_kg": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"batch_id"?: string | null,"cause"?: string | null,"client_request_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"destination"?: string | null,"exit_date": string,"exit_type": string,"farm_id": string,"id"?: string,"lot_id"?: string | null,"notes"?: string | null,"previous_status"?: string,"row_version"?: number,"sync_updated_at"?: string,"tenant_id": string,"updated_at"?: string,"updated_by"?: string | null,"weight_kg"?: number | null
                  }
                  Update: {
                    "animal_id"?: string,"batch_id"?: string | null,"cause"?: string | null,"client_request_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"destination"?: string | null,"exit_date"?: string,"exit_type"?: string,"farm_id"?: string,"id"?: string,"lot_id"?: string | null,"notes"?: string | null,"previous_status"?: string,"row_version"?: number,"sync_updated_at"?: string,"tenant_id"?: string,"updated_at"?: string,"updated_by"?: string | null,"weight_kg"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "animal_exits_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "animal_exits_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_animal_owners"
      referencedColumns: ["animal_id","farm_id"]
    },{
      foreignKeyName: "animal_exits_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_animal_performance"
      referencedColumns: ["animal_id","farm_id"]
    },{
      foreignKeyName: "animal_exits_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_animals"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "animal_exits_lot_fk"
      columns: ["lot_id","farm_id"]
isOneToOne: false
      referencedRelation: "lots"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "animal_exits_lot_fk"
      columns: ["lot_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_lot_summary"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "animal_exits_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"animal_movements": {
                  Row: {
                    "animal_id": string,"batch_id": string | null,"created_at": string,"created_by": string | null,"deleted_at": string | null,"farm_id": string,"from_lot_id": string | null,"id": string,"movement_date": string,"reason": string | null,"row_version": number,"sync_updated_at": string,"tenant_id": string,"to_lot_id": string | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"batch_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"farm_id": string,"from_lot_id"?: string | null,"id"?: string,"movement_date"?: string,"reason"?: string | null,"row_version"?: number,"sync_updated_at"?: string,"tenant_id": string,"to_lot_id"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "animal_id"?: string,"batch_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"farm_id"?: string,"from_lot_id"?: string | null,"id"?: string,"movement_date"?: string,"reason"?: string | null,"row_version"?: number,"sync_updated_at"?: string,"tenant_id"?: string,"to_lot_id"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "animal_movements_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "animal_movements_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_animal_owners"
      referencedColumns: ["animal_id","farm_id"]
    },{
      foreignKeyName: "animal_movements_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_animal_performance"
      referencedColumns: ["animal_id","farm_id"]
    },{
      foreignKeyName: "animal_movements_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_animals"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "animal_movements_from_fk"
      columns: ["from_lot_id","farm_id"]
isOneToOne: false
      referencedRelation: "lots"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "animal_movements_from_fk"
      columns: ["from_lot_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_lot_summary"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "animal_movements_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "animal_movements_to_fk"
      columns: ["to_lot_id","farm_id"]
isOneToOne: false
      referencedRelation: "lots"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "animal_movements_to_fk"
      columns: ["to_lot_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_lot_summary"
      referencedColumns: ["id","farm_id"]
    }
                  ]
                },"animal_owners": {
                  Row: {
                    "animal_id": string,"created_at": string,"created_by": string | null,"deleted_at": string | null,"farm_id": string,"id": string,"owner_id": string,"row_version": number,"share_pct": number,"sync_updated_at": string,"tenant_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"farm_id": string,"id"?: string,"owner_id": string,"row_version"?: number,"share_pct": number,"sync_updated_at"?: string,"tenant_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "animal_id"?: string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"farm_id"?: string,"id"?: string,"owner_id"?: string,"row_version"?: number,"share_pct"?: number,"sync_updated_at"?: string,"tenant_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "animal_owners_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "animal_owners_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_animal_owners"
      referencedColumns: ["animal_id","farm_id"]
    },{
      foreignKeyName: "animal_owners_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_animal_performance"
      referencedColumns: ["animal_id","farm_id"]
    },{
      foreignKeyName: "animal_owners_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_animals"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "animal_owners_farm_fk"
      columns: ["farm_id","tenant_id"]
isOneToOne: false
      referencedRelation: "farms"
      referencedColumns: ["id","tenant_id"]
    },{
      foreignKeyName: "animal_owners_owner_fk"
      columns: ["owner_id","tenant_id"]
isOneToOne: false
      referencedRelation: "owners"
      referencedColumns: ["id","tenant_id"]
    },{
      foreignKeyName: "animal_owners_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"animals": {
                  Row: {
                    "birth_date": string | null,"breed": string | null,"category_id": string,"coat": string | null,"created_at": string,"created_by": string | null,"deleted_at": string | null,"ear_tag": string,"entry_date": string,"farm_id": string,"id": string,"last_weighing_at": string | null,"last_weight_kg": number | null,"lot_id": string | null,"name": string | null,"notes": string | null,"origin": string,"rfid": string | null,"row_version": number,"sex": string,"status": string,"sync_updated_at": string,"tenant_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "birth_date"?: string | null,"breed"?: string | null,"category_id": string,"coat"?: string | null,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"ear_tag": string,"entry_date"?: string,"farm_id": string,"id"?: string,"last_weighing_at"?: string | null,"last_weight_kg"?: number | null,"lot_id"?: string | null,"name"?: string | null,"notes"?: string | null,"origin"?: string,"rfid"?: string | null,"row_version"?: number,"sex": string,"status"?: string,"sync_updated_at"?: string,"tenant_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "birth_date"?: string | null,"breed"?: string | null,"category_id"?: string,"coat"?: string | null,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"ear_tag"?: string,"entry_date"?: string,"farm_id"?: string,"id"?: string,"last_weighing_at"?: string | null,"last_weight_kg"?: number | null,"lot_id"?: string | null,"name"?: string | null,"notes"?: string | null,"origin"?: string,"rfid"?: string | null,"row_version"?: number,"sex"?: string,"status"?: string,"sync_updated_at"?: string,"tenant_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "animals_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "animal_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "animals_farm_fk"
      columns: ["farm_id","tenant_id"]
isOneToOne: false
      referencedRelation: "farms"
      referencedColumns: ["id","tenant_id"]
    },{
      foreignKeyName: "animals_lot_fk"
      columns: ["lot_id","farm_id"]
isOneToOne: false
      referencedRelation: "lots"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "animals_lot_fk"
      columns: ["lot_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_lot_summary"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "animals_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"changed_fields": (string)[] | null,"created_at": string,"farm_id": string | null,"id": number,"new_data": Json | null,"old_data": Json | null,"record_id": string | null,"table_name": string,"tenant_id": string | null,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"changed_fields"?: (string)[] | null,"created_at"?: string,"farm_id"?: string | null,"id"?: never,"new_data"?: Json | null,"old_data"?: Json | null,"record_id"?: string | null,"table_name": string,"tenant_id"?: string | null,"user_id"?: string | null
                  }
                  Update: {
                    "action"?: string,"changed_fields"?: (string)[] | null,"created_at"?: string,"farm_id"?: string | null,"id"?: never,"new_data"?: Json | null,"old_data"?: Json | null,"record_id"?: string | null,"table_name"?: string,"tenant_id"?: string | null,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"dewormings": {
                  Row: {
                    "animal_id": string,"applied_at": string,"client_request_id": string | null,"created_at": string,"created_by": string | null,"deleted_at": string | null,"dose": string | null,"farm_id": string,"id": string,"next_application_date": string | null,"notes": string | null,"product_id": string,"responsible_name": string | null,"responsible_user_id": string | null,"row_version": number,"sync_updated_at": string,"tenant_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"applied_at": string,"client_request_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"dose"?: string | null,"farm_id": string,"id"?: string,"next_application_date"?: string | null,"notes"?: string | null,"product_id": string,"responsible_name"?: string | null,"responsible_user_id"?: string | null,"row_version"?: number,"sync_updated_at"?: string,"tenant_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "animal_id"?: string,"applied_at"?: string,"client_request_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"dose"?: string | null,"farm_id"?: string,"id"?: string,"next_application_date"?: string | null,"notes"?: string | null,"product_id"?: string,"responsible_name"?: string | null,"responsible_user_id"?: string | null,"row_version"?: number,"sync_updated_at"?: string,"tenant_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "dewormings_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "dewormings_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_animal_owners"
      referencedColumns: ["animal_id","farm_id"]
    },{
      foreignKeyName: "dewormings_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_animal_performance"
      referencedColumns: ["animal_id","farm_id"]
    },{
      foreignKeyName: "dewormings_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_animals"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "dewormings_product_fk"
      columns: ["product_id","tenant_id"]
isOneToOne: false
      referencedRelation: "health_products"
      referencedColumns: ["id","tenant_id"]
    },{
      foreignKeyName: "dewormings_responsible_user_id_fkey"
      columns: ["responsible_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "dewormings_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"diets": {
                  Row: {
                    "active": boolean,"code": string,"cost_per_kg": number | null,"created_at": string,"created_by": string | null,"deleted_at": string | null,"description": string | null,"dry_matter_pct": number | null,"id": string,"name": string,"row_version": number,"sync_updated_at": string,"tenant_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"code": string,"cost_per_kg"?: number | null,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"description"?: string | null,"dry_matter_pct"?: number | null,"id"?: string,"name": string,"row_version"?: number,"sync_updated_at"?: string,"tenant_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"code"?: string,"cost_per_kg"?: number | null,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"description"?: string | null,"dry_matter_pct"?: number | null,"id"?: string,"name"?: string,"row_version"?: number,"sync_updated_at"?: string,"tenant_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "diets_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"equipment": {
                  Row: {
                    "active": boolean,"address": string | null,"connection_type": string,"created_at": string,"created_by": string | null,"deleted_at": string | null,"equipment_type": string,"farm_id": string,"id": string,"is_simulator": boolean,"manufacturer": string | null,"model": string | null,"name": string,"port": number | null,"row_version": number,"settings": NonNullable<Json>,"sync_updated_at": string,"tenant_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"address"?: string | null,"connection_type": string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"equipment_type": string,"farm_id": string,"id"?: string,"is_simulator"?: boolean,"manufacturer"?: string | null,"model"?: string | null,"name": string,"port"?: number | null,"row_version"?: number,"settings"?: NonNullable<Json>,"sync_updated_at"?: string,"tenant_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"address"?: string | null,"connection_type"?: string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"equipment_type"?: string,"farm_id"?: string,"id"?: string,"is_simulator"?: boolean,"manufacturer"?: string | null,"model"?: string | null,"name"?: string,"port"?: number | null,"row_version"?: number,"settings"?: NonNullable<Json>,"sync_updated_at"?: string,"tenant_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "equipment_farm_fk"
      columns: ["farm_id","tenant_id"]
isOneToOne: false
      referencedRelation: "farms"
      referencedColumns: ["id","tenant_id"]
    },{
      foreignKeyName: "equipment_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"farm_owners": {
                  Row: {
                    "created_at": string,"created_by": string | null,"deleted_at": string | null,"farm_id": string,"id": string,"owner_id": string,"row_version": number,"share_pct": number,"sync_updated_at": string,"tenant_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"farm_id": string,"id"?: string,"owner_id": string,"row_version"?: number,"share_pct": number,"sync_updated_at"?: string,"tenant_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"farm_id"?: string,"id"?: string,"owner_id"?: string,"row_version"?: number,"share_pct"?: number,"sync_updated_at"?: string,"tenant_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "farm_owners_farm_fk"
      columns: ["farm_id","tenant_id"]
isOneToOne: false
      referencedRelation: "farms"
      referencedColumns: ["id","tenant_id"]
    },{
      foreignKeyName: "farm_owners_owner_fk"
      columns: ["owner_id","tenant_id"]
isOneToOne: false
      referencedRelation: "owners"
      referencedColumns: ["id","tenant_id"]
    },{
      foreignKeyName: "farm_owners_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"farms": {
                  Row: {
                    "active": boolean,"city": string | null,"code": string,"created_at": string,"created_by": string | null,"deleted_at": string | null,"id": string,"name": string,"notes": string | null,"owner_name": string | null,"planted_area_ha": number,"row_version": number,"state": string | null,"sync_updated_at": string,"tenant_id": string,"total_area_ha": number,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"city"?: string | null,"code": string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"owner_name"?: string | null,"planted_area_ha"?: number,"row_version"?: number,"state"?: string | null,"sync_updated_at"?: string,"tenant_id": string,"total_area_ha": number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"city"?: string | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"owner_name"?: string | null,"planted_area_ha"?: number,"row_version"?: number,"state"?: string | null,"sync_updated_at"?: string,"tenant_id"?: string,"total_area_ha"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "farms_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"feedings": {
                  Row: {
                    "client_request_id": string | null,"created_at": string,"created_by": string | null,"deleted_at": string | null,"diet_id": string,"farm_id": string,"feeding_date": string,"feedlot_lot_id": string,"head_count": number,"id": string,"leftover_kg": number | null,"meal_number": number,"notes": string | null,"quantity_kg": number,"row_version": number,"sync_updated_at": string,"tenant_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "client_request_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"diet_id": string,"farm_id": string,"feeding_date": string,"feedlot_lot_id": string,"head_count": number,"id"?: string,"leftover_kg"?: number | null,"meal_number"?: number,"notes"?: string | null,"quantity_kg": number,"row_version"?: number,"sync_updated_at"?: string,"tenant_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "client_request_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"diet_id"?: string,"farm_id"?: string,"feeding_date"?: string,"feedlot_lot_id"?: string,"head_count"?: number,"id"?: string,"leftover_kg"?: number | null,"meal_number"?: number,"notes"?: string | null,"quantity_kg"?: number,"row_version"?: number,"sync_updated_at"?: string,"tenant_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "feedings_diet_fk"
      columns: ["diet_id","tenant_id"]
isOneToOne: false
      referencedRelation: "diets"
      referencedColumns: ["id","tenant_id"]
    },{
      foreignKeyName: "feedings_lot_fk"
      columns: ["feedlot_lot_id","farm_id"]
isOneToOne: false
      referencedRelation: "feedlot_lots"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "feedings_lot_fk"
      columns: ["feedlot_lot_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_feedlot_lot_indicators"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "feedings_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"feedlot_animals": {
                  Row: {
                    "animal_id": string,"created_at": string,"created_by": string | null,"deleted_at": string | null,"entry_date": string,"entry_weight_kg": number,"exit_date": string | null,"exit_weight_kg": number | null,"farm_id": string,"feedlot_lot_id": string,"id": string,"row_version": number,"sync_updated_at": string,"tenant_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"entry_date": string,"entry_weight_kg": number,"exit_date"?: string | null,"exit_weight_kg"?: number | null,"farm_id": string,"feedlot_lot_id": string,"id"?: string,"row_version"?: number,"sync_updated_at"?: string,"tenant_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "animal_id"?: string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"entry_date"?: string,"entry_weight_kg"?: number,"exit_date"?: string | null,"exit_weight_kg"?: number | null,"farm_id"?: string,"feedlot_lot_id"?: string,"id"?: string,"row_version"?: number,"sync_updated_at"?: string,"tenant_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "feedlot_animals_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "feedlot_animals_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_animal_owners"
      referencedColumns: ["animal_id","farm_id"]
    },{
      foreignKeyName: "feedlot_animals_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_animal_performance"
      referencedColumns: ["animal_id","farm_id"]
    },{
      foreignKeyName: "feedlot_animals_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_animals"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "feedlot_animals_lot_fk"
      columns: ["feedlot_lot_id","farm_id"]
isOneToOne: false
      referencedRelation: "feedlot_lots"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "feedlot_animals_lot_fk"
      columns: ["feedlot_lot_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_feedlot_lot_indicators"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "feedlot_animals_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"feedlot_lots": {
                  Row: {
                    "code": string,"created_at": string,"created_by": string | null,"deleted_at": string | null,"diet_id": string | null,"end_date": string | null,"expected_end_date": string | null,"farm_id": string,"id": string,"notes": string | null,"pen_id": string,"row_version": number,"start_date": string,"status": string,"sync_updated_at": string,"target_weight_kg": number | null,"tenant_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"diet_id"?: string | null,"end_date"?: string | null,"expected_end_date"?: string | null,"farm_id": string,"id"?: string,"notes"?: string | null,"pen_id": string,"row_version"?: number,"start_date": string,"status"?: string,"sync_updated_at"?: string,"target_weight_kg"?: number | null,"tenant_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"diet_id"?: string | null,"end_date"?: string | null,"expected_end_date"?: string | null,"farm_id"?: string,"id"?: string,"notes"?: string | null,"pen_id"?: string,"row_version"?: number,"start_date"?: string,"status"?: string,"sync_updated_at"?: string,"target_weight_kg"?: number | null,"tenant_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "feedlot_lots_diet_fk"
      columns: ["diet_id","tenant_id"]
isOneToOne: false
      referencedRelation: "diets"
      referencedColumns: ["id","tenant_id"]
    },{
      foreignKeyName: "feedlot_lots_farm_fk"
      columns: ["farm_id","tenant_id"]
isOneToOne: false
      referencedRelation: "farms"
      referencedColumns: ["id","tenant_id"]
    },{
      foreignKeyName: "feedlot_lots_pen_fk"
      columns: ["pen_id","farm_id"]
isOneToOne: false
      referencedRelation: "pens"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "feedlot_lots_pen_fk"
      columns: ["pen_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_pen_occupancy"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "feedlot_lots_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"health_products": {
                  Row: {
                    "active": boolean,"created_at": string,"created_by": string | null,"default_dose": string | null,"default_interval_days": number | null,"deleted_at": string | null,"id": string,"kind": string,"manufacturer": string | null,"name": string,"row_version": number,"sync_updated_at": string,"target": string | null,"tenant_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"created_by"?: string | null,"default_dose"?: string | null,"default_interval_days"?: number | null,"deleted_at"?: string | null,"id"?: string,"kind": string,"manufacturer"?: string | null,"name": string,"row_version"?: number,"sync_updated_at"?: string,"target"?: string | null,"tenant_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"created_by"?: string | null,"default_dose"?: string | null,"default_interval_days"?: number | null,"deleted_at"?: string | null,"id"?: string,"kind"?: string,"manufacturer"?: string | null,"name"?: string,"row_version"?: number,"sync_updated_at"?: string,"target"?: string | null,"tenant_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "health_products_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"lots": {
                  Row: {
                    "active": boolean,"category_id": string | null,"code": string,"created_at": string,"created_by": string | null,"deleted_at": string | null,"description": string | null,"farm_id": string,"id": string,"name": string | null,"row_version": number,"sync_updated_at": string,"tenant_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"category_id"?: string | null,"code": string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"description"?: string | null,"farm_id": string,"id"?: string,"name"?: string | null,"row_version"?: number,"sync_updated_at"?: string,"tenant_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"category_id"?: string | null,"code"?: string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"description"?: string | null,"farm_id"?: string,"id"?: string,"name"?: string | null,"row_version"?: number,"sync_updated_at"?: string,"tenant_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "lots_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "animal_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lots_farm_fk"
      columns: ["farm_id","tenant_id"]
isOneToOne: false
      referencedRelation: "farms"
      referencedColumns: ["id","tenant_id"]
    },{
      foreignKeyName: "lots_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"owners": {
                  Row: {
                    "active": boolean,"created_at": string,"created_by": string | null,"deleted_at": string | null,"document": string | null,"email": string | null,"id": string,"name": string,"notes": string | null,"phone": string | null,"row_version": number,"sync_updated_at": string,"tenant_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"document"?: string | null,"email"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"phone"?: string | null,"row_version"?: number,"sync_updated_at"?: string,"tenant_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"document"?: string | null,"email"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"phone"?: string | null,"row_version"?: number,"sync_updated_at"?: string,"tenant_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "owners_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"pens": {
                  Row: {
                    "active": boolean,"area_m2": number | null,"capacity": number,"code": string,"created_at": string,"created_by": string | null,"deleted_at": string | null,"farm_id": string,"id": string,"name": string | null,"row_version": number,"sync_updated_at": string,"tenant_id": string,"trough_length_m": number | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"area_m2"?: number | null,"capacity": number,"code": string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"farm_id": string,"id"?: string,"name"?: string | null,"row_version"?: number,"sync_updated_at"?: string,"tenant_id": string,"trough_length_m"?: number | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"area_m2"?: number | null,"capacity"?: number,"code"?: string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"farm_id"?: string,"id"?: string,"name"?: string | null,"row_version"?: number,"sync_updated_at"?: string,"tenant_id"?: string,"trough_length_m"?: number | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "pens_farm_fk"
      columns: ["farm_id","tenant_id"]
isOneToOne: false
      referencedRelation: "farms"
      referencedColumns: ["id","tenant_id"]
    },{
      foreignKeyName: "pens_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"permissions": {
                  Row: {
                    "code": string,"description": string,"module": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"description": string,"module": string
                  }
                  Update: {
                    "code"?: string,"description"?: string,"module"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "active": boolean,"active_farm_id": string | null,"created_at": string,"created_by": string | null,"deleted_at": string | null,"email": string,"full_name": string,"id": string,"is_platform_admin": boolean,"last_access_at": string | null,"phone": string | null,"row_version": number,"sync_updated_at": string,"tenant_id": string | null,"tenant_role": string | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"active_farm_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"email": string,"full_name"?: string,"id": string,"is_platform_admin"?: boolean,"last_access_at"?: string | null,"phone"?: string | null,"row_version"?: number,"sync_updated_at"?: string,"tenant_id"?: string | null,"tenant_role"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"active_farm_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"email"?: string,"full_name"?: string,"id"?: string,"is_platform_admin"?: boolean,"last_access_at"?: string | null,"phone"?: string | null,"row_version"?: number,"sync_updated_at"?: string,"tenant_id"?: string | null,"tenant_role"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_active_farm_fk"
      columns: ["active_farm_id"]
isOneToOne: false
      referencedRelation: "farms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profiles_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profiles_tenant_role_fkey"
      columns: ["tenant_role"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["code"]
    }
                  ]
                },"role_permissions": {
                  Row: {
                    "permission_code": string,"role_code": string
                  }
                  ComputedFields: never
                  Insert: {
                    "permission_code": string,"role_code": string
                  }
                  Update: {
                    "permission_code"?: string,"role_code"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "role_permissions_permission_code_fkey"
      columns: ["permission_code"]
isOneToOne: false
      referencedRelation: "permissions"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "role_permissions_role_code_fkey"
      columns: ["role_code"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["code"]
    }
                  ]
                },"roles": {
                  Row: {
                    "code": string,"description": string,"name": string,"scope": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"description"?: string,"name": string,"scope": string,"sort_order"?: number
                  }
                  Update: {
                    "code"?: string,"description"?: string,"name"?: string,"scope"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"sync_devices": {
                  Row: {
                    "app_version": string | null,"created_at": string,"deleted_at": string | null,"device_name": string,"id": string,"last_sync_at": string | null,"platform": string,"tenant_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "app_version"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"device_name": string,"id"?: string,"last_sync_at"?: string | null,"platform": string,"tenant_id": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "app_version"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"device_name"?: string,"id"?: string,"last_sync_at"?: string | null,"platform"?: string,"tenant_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sync_devices_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sync_devices_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"sync_operations": {
                  Row: {
                    "attempts": number,"client_request_id": string,"created_at": string,"device_id": string | null,"error_message": string | null,"id": string,"operation": string,"payload": Json | null,"processed_at": string | null,"record_id": string | null,"status": string,"table_name": string,"tenant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"client_request_id": string,"created_at"?: string,"device_id"?: string | null,"error_message"?: string | null,"id"?: string,"operation": string,"payload"?: Json | null,"processed_at"?: string | null,"record_id"?: string | null,"status"?: string,"table_name": string,"tenant_id": string
                  }
                  Update: {
                    "attempts"?: number,"client_request_id"?: string,"created_at"?: string,"device_id"?: string | null,"error_message"?: string | null,"id"?: string,"operation"?: string,"payload"?: Json | null,"processed_at"?: string | null,"record_id"?: string | null,"status"?: string,"table_name"?: string,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sync_operations_device_id_fkey"
      columns: ["device_id"]
isOneToOne: false
      referencedRelation: "sync_devices"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sync_operations_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"tenant_settings": {
                  Row: {
                    "row_version": number,"settings": NonNullable<Json>,"tenant_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "row_version"?: number,"settings"?: NonNullable<Json>,"tenant_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "row_version"?: number,"settings"?: NonNullable<Json>,"tenant_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "tenant_settings_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: true
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"tenants": {
                  Row: {
                    "active": boolean,"created_at": string,"created_by": string | null,"deleted_at": string | null,"document": string | null,"id": string,"is_demo": boolean,"legal_name": string | null,"name": string,"row_version": number,"sync_updated_at": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"document"?: string | null,"id"?: string,"is_demo"?: boolean,"legal_name"?: string | null,"name": string,"row_version"?: number,"sync_updated_at"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"document"?: string | null,"id"?: string,"is_demo"?: boolean,"legal_name"?: string | null,"name"?: string,"row_version"?: number,"sync_updated_at"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"user_farms": {
                  Row: {
                    "created_at": string,"created_by": string | null,"deleted_at": string | null,"farm_id": string,"id": string,"role_code": string,"row_version": number,"sync_updated_at": string,"tenant_id": string,"updated_at": string,"updated_by": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"farm_id": string,"id"?: string,"role_code": string,"row_version"?: number,"sync_updated_at"?: string,"tenant_id": string,"updated_at"?: string,"updated_by"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"farm_id"?: string,"id"?: string,"role_code"?: string,"row_version"?: number,"sync_updated_at"?: string,"tenant_id"?: string,"updated_at"?: string,"updated_by"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_farms_farm_fk"
      columns: ["farm_id","tenant_id"]
isOneToOne: false
      referencedRelation: "farms"
      referencedColumns: ["id","tenant_id"]
    },{
      foreignKeyName: "user_farms_role_code_fkey"
      columns: ["role_code"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "user_farms_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_farms_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"vaccinations": {
                  Row: {
                    "animal_id": string,"applied_at": string,"client_request_id": string | null,"created_at": string,"created_by": string | null,"deleted_at": string | null,"dose": string | null,"farm_id": string,"id": string,"next_dose_date": string | null,"notes": string | null,"product_batch": string | null,"product_id": string,"responsible_name": string,"responsible_user_id": string | null,"row_version": number,"sync_updated_at": string,"tenant_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"applied_at"?: string,"client_request_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"dose"?: string | null,"farm_id": string,"id"?: string,"next_dose_date"?: string | null,"notes"?: string | null,"product_batch"?: string | null,"product_id": string,"responsible_name": string,"responsible_user_id"?: string | null,"row_version"?: number,"sync_updated_at"?: string,"tenant_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "animal_id"?: string,"applied_at"?: string,"client_request_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"dose"?: string | null,"farm_id"?: string,"id"?: string,"next_dose_date"?: string | null,"notes"?: string | null,"product_batch"?: string | null,"product_id"?: string,"responsible_name"?: string,"responsible_user_id"?: string | null,"row_version"?: number,"sync_updated_at"?: string,"tenant_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "vaccinations_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "vaccinations_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_animal_owners"
      referencedColumns: ["animal_id","farm_id"]
    },{
      foreignKeyName: "vaccinations_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_animal_performance"
      referencedColumns: ["animal_id","farm_id"]
    },{
      foreignKeyName: "vaccinations_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_animals"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "vaccinations_product_fk"
      columns: ["product_id","tenant_id"]
isOneToOne: false
      referencedRelation: "health_products"
      referencedColumns: ["id","tenant_id"]
    },{
      foreignKeyName: "vaccinations_responsible_user_id_fkey"
      columns: ["responsible_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vaccinations_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"weighings": {
                  Row: {
                    "animal_id": string,"client_request_id": string | null,"created_at": string,"created_by": string | null,"deleted_at": string | null,"equipment_id": string | null,"farm_id": string,"id": string,"lot_id": string | null,"notes": string | null,"rfid_read": string | null,"row_version": number,"source": string,"sync_updated_at": string,"tenant_id": string,"updated_at": string,"updated_by": string | null,"weighed_at": string,"weight_kg": number
                  }
                  ComputedFields: never
                  Insert: {
                    "animal_id": string,"client_request_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"equipment_id"?: string | null,"farm_id": string,"id"?: string,"lot_id"?: string | null,"notes"?: string | null,"rfid_read"?: string | null,"row_version"?: number,"source"?: string,"sync_updated_at"?: string,"tenant_id": string,"updated_at"?: string,"updated_by"?: string | null,"weighed_at"?: string,"weight_kg": number
                  }
                  Update: {
                    "animal_id"?: string,"client_request_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"equipment_id"?: string | null,"farm_id"?: string,"id"?: string,"lot_id"?: string | null,"notes"?: string | null,"rfid_read"?: string | null,"row_version"?: number,"source"?: string,"sync_updated_at"?: string,"tenant_id"?: string,"updated_at"?: string,"updated_by"?: string | null,"weighed_at"?: string,"weight_kg"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "weighings_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "weighings_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_animal_owners"
      referencedColumns: ["animal_id","farm_id"]
    },{
      foreignKeyName: "weighings_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_animal_performance"
      referencedColumns: ["animal_id","farm_id"]
    },{
      foreignKeyName: "weighings_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_animals"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "weighings_equipment_id_fkey"
      columns: ["equipment_id"]
isOneToOne: false
      referencedRelation: "equipment"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "weighings_lot_fk"
      columns: ["lot_id","farm_id"]
isOneToOne: false
      referencedRelation: "lots"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "weighings_lot_fk"
      columns: ["lot_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_lot_summary"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "weighings_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "v_animal_exits": {
                  Row: {
                    "animal_id": string,"batch_id": string | null,"category_id": string,"category_name": string,"cause": string | null,"created_at": string,"destination": string | null,"ear_tag": string,"exit_date": string,"exit_type": string,"farm_code": string,"farm_id": string,"farm_name": string,"id": string,"lot_code": string | null,"lot_id": string | null,"notes": string | null,"rfid": string | null,"row_version": number,"sex": string,"tenant_id": string,"weight_kg": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "animal_exits_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "animals"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "animal_exits_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_animal_owners"
      referencedColumns: ["animal_id","farm_id"]
    },{
      foreignKeyName: "animal_exits_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_animal_performance"
      referencedColumns: ["animal_id","farm_id"]
    },{
      foreignKeyName: "animal_exits_animal_fk"
      columns: ["animal_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_animals"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "animal_exits_lot_fk"
      columns: ["lot_id","farm_id"]
isOneToOne: false
      referencedRelation: "lots"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "animal_exits_lot_fk"
      columns: ["lot_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_lot_summary"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "animal_exits_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "animals_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "animal_categories"
      referencedColumns: ["id"]
    }
                  ]
                },"v_animal_owners": {
                  Row: {
                    "animal_id": string,"farm_id": string,"owner_id": string | null,"owner_name": string,"share_pct": number | null,"source": string | null,"tenant_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "animals_farm_fk"
      columns: ["farm_id","tenant_id"]
isOneToOne: false
      referencedRelation: "farms"
      referencedColumns: ["id","tenant_id"]
    },{
      foreignKeyName: "animals_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"v_animal_performance": {
                  Row: {
                    "animal_id": string,"days_between": number | null,"farm_id": string,"first_weighed_at": string | null,"first_weight_kg": number | null,"gmd_kg": number | null,"last_weighed_at": string | null,"last_weight_kg": number | null,"tenant_id": string,"total_gain_kg": number | null,"weighings_count": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "animals_farm_fk"
      columns: ["farm_id","tenant_id"]
isOneToOne: false
      referencedRelation: "farms"
      referencedColumns: ["id","tenant_id"]
    },{
      foreignKeyName: "animals_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"v_animals": {
                  Row: {
                    "active_feedlot_lot_code": string | null,"active_feedlot_lot_id": string | null,"age_months": number | null,"birth_date": string | null,"breed": string | null,"category_id": string,"category_name": string,"coat": string | null,"created_at": string,"created_by": string | null,"deleted_at": string | null,"ear_tag": string,"entry_date": string,"farm_code": string,"farm_id": string,"farm_name": string,"has_own_owners": boolean | null,"id": string,"last_weighing_at": string | null,"last_weight_kg": number | null,"lot_code": string | null,"lot_id": string | null,"lot_name": string | null,"name": string | null,"notes": string | null,"origin": string,"owner_ids": (string)[] | null,"rfid": string | null,"row_version": number,"sex": string,"status": string,"sync_updated_at": string,"tenant_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "animals_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "animal_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "animals_farm_fk"
      columns: ["farm_id","tenant_id"]
isOneToOne: false
      referencedRelation: "farms"
      referencedColumns: ["id","tenant_id"]
    },{
      foreignKeyName: "animals_lot_fk"
      columns: ["lot_id","farm_id"]
isOneToOne: false
      referencedRelation: "lots"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "animals_lot_fk"
      columns: ["lot_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_lot_summary"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "animals_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"v_feedlot_lot_indicators": {
                  Row: {
                    "active_heads": number | null,"avg_consumption_kg_head_day": number | null,"avg_current_weight_kg": number | null,"avg_days_on_feed": number | null,"avg_entry_weight_kg": number | null,"code": string,"diet_id": string | null,"diet_name": string | null,"end_date": string | null,"expected_end_date": string | null,"farm_id": string,"farm_name": string,"feeding_days": number | null,"gmd_kg": number | null,"id": string,"lot_days": number | null,"notes": string | null,"pen_capacity": number,"pen_code": string,"pen_id": string,"row_version": number,"start_date": string,"status": string,"target_weight_kg": number | null,"tenant_id": string,"total_feed_kg": number | null,"total_heads": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "feedlot_lots_diet_fk"
      columns: ["diet_id","tenant_id"]
isOneToOne: false
      referencedRelation: "diets"
      referencedColumns: ["id","tenant_id"]
    },{
      foreignKeyName: "feedlot_lots_farm_fk"
      columns: ["farm_id","tenant_id"]
isOneToOne: false
      referencedRelation: "farms"
      referencedColumns: ["id","tenant_id"]
    },{
      foreignKeyName: "feedlot_lots_pen_fk"
      columns: ["pen_id","farm_id"]
isOneToOne: false
      referencedRelation: "pens"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "feedlot_lots_pen_fk"
      columns: ["pen_id","farm_id"]
isOneToOne: false
      referencedRelation: "v_pen_occupancy"
      referencedColumns: ["id","farm_id"]
    },{
      foreignKeyName: "feedlot_lots_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"v_health_history": {
                  Row: {
                    "animal_id": string | null,"applied_at": string | null,"created_at": string | null,"dose": string | null,"farm_id": string | null,"id": string | null,"kind": string | null,"next_date": string | null,"notes": string | null,"product_name": string | null,"responsible_name": string | null,"tenant_id": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"v_lot_summary": {
                  Row: {
                    "active": boolean,"avg_weight_kg": number | null,"category_id": string | null,"category_name": string | null,"code": string,"created_at": string,"description": string | null,"farm_id": string,"farm_name": string,"head_count": number | null,"id": string,"name": string | null,"row_version": number,"tenant_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "lots_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "animal_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lots_farm_fk"
      columns: ["farm_id","tenant_id"]
isOneToOne: false
      referencedRelation: "farms"
      referencedColumns: ["id","tenant_id"]
    },{
      foreignKeyName: "lots_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"v_pen_occupancy": {
                  Row: {
                    "active": boolean,"active_lot_code": string | null,"active_lot_id": string | null,"area_m2": number | null,"capacity": number,"code": string,"farm_id": string,"farm_name": string,"id": string,"name": string | null,"occupancy_pct": number | null,"occupied": number | null,"row_version": number,"tenant_id": string,"trough_length_m": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "pens_farm_fk"
      columns: ["farm_id","tenant_id"]
isOneToOne: false
      referencedRelation: "farms"
      referencedColumns: ["id","tenant_id"]
    },{
      foreignKeyName: "pens_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "accessible_farm_ids":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"apply_standard_triggers":
{ Args: { "p_audit": boolean,"p_table": unknown,"p_with_farm": boolean }; Returns: undefined
                           },
"cancel_exit":
{ Args: { "p_exit_id": string }; Returns: undefined
                           },
"clear_farm_data":
{ Args: { "p_confirm_code": string,"p_farm_id": string }; Returns: Json
                           },
"current_profile_tenant":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"dashboard_summary":
{ Args: { "p_category_id"?: string,"p_end"?: string,"p_farm_id"?: string,"p_lot_id"?: string,"p_start"?: string }; Returns: Json
                           },
"delete_record":
{ Args: { "p_entity": string,"p_id": string }; Returns: Json
                           },
"delete_records":
{ Args: { "p_entity": string,"p_ids": (string)[] }; Returns: Json
                           },
"exit_status":
{ Args: { "p_exit_type": string }; Returns: string
                           },
"farm_role":
{ Args: { "p_farm_id": string }; Returns: string
                           },
"feedlot_add_animals":
{ Args: { "p_animal_ids": (string)[],"p_entry_date": string,"p_entry_weights": (number)[],"p_feedlot_lot_id": string }; Returns: number
                           },
"feedlot_close_lot":
{ Args: { "p_end_date": string,"p_feedlot_lot_id": string }; Returns: number
                           },
"feedlot_remove_animal":
{ Args: { "p_exit_date": string,"p_exit_weight_kg"?: number,"p_feedlot_animal_id": string }; Returns: undefined
                           },
"fmt_pct":
{ Args: { "p": number }; Returns: string
                           },
"has_farm_access":
{ Args: { "p_farm_id": string }; Returns: boolean
                           },
"has_permission":
{ Args: { "p_farm_id": string,"p_permission": string }; Returns: boolean
                           },
"has_tenant_permission":
{ Args: { "p_permission": string }; Returns: boolean
                           },
"health_agenda":
{ Args: { "p_days"?: number,"p_farm_id"?: string,"p_overdue_days"?: number }; Returns: {
              "animal_ids": (string)[],"animals": number,"due_date": string,"farm_id": string,"farm_name": string,"kind": string,"lot_code": string,"lot_id": string,"overdue": boolean,"product_id": string,"product_name": string
            }[]
                           },
"import_animals":
{ Args: { "p_farm_id": string,"p_rows": Json }; Returns: number
                           },
"is_platform_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_tenant_owner":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"move_animals":
{ Args: { "p_animal_ids": (string)[],"p_movement_date"?: string,"p_reason"?: string,"p_to_lot_id": string }; Returns: number
                           },
"owner_summary":
{ Args: { "p_farm_ids"?: (string)[] }; Returns: {
              "active": boolean,"animals": number,"document": string,"email": string,"equivalent_heads": number,"farms": Json,"name": string,"notes": string,"owner_id": string,"phone": string,"row_version": number
            }[]
                           },
"parse_owner_shares":
{ Args: { "p_shares": Json,"p_tenant": string }; Returns: {
              "owner_id": string,"share_pct": number
            }[]
                           },
"refresh_animal_last_weight":
{ Args: { "p_animal_id": string }; Returns: undefined
                           },
"register_access":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"register_exits":
{ Args: { "p_animal_ids": (string)[],"p_cause"?: string,"p_client_request_id"?: string,"p_destination"?: string,"p_exit_date": string,"p_exit_type": string,"p_notes"?: string,"p_weights"?: (number)[] }; Returns: number
                           },
"register_weighing":
{ Args: { "p_animal_id": string,"p_client_request_id"?: string,"p_equipment_id"?: string,"p_notes"?: string,"p_rfid_read"?: string,"p_source"?: string,"p_weighed_at"?: string,"p_weight_kg": number }; Returns: string
                           },
"register_weighings":
{ Args: { "p_animal_ids": (string)[],"p_client_request_id"?: string,"p_notes"?: string,"p_weighed_at"?: string,"p_weights": (number)[] }; Returns: number
                           },
"set_active_farm":
{ Args: { "p_farm_id": string }; Returns: undefined
                           },
"set_animal_owners":
{ Args: { "p_animal_ids": (string)[],"p_shares": Json }; Returns: number
                           },
"set_farm_owners":
{ Args: { "p_farm_id": string,"p_shares": Json }; Returns: number
                           },
"soft_delete_where":
{ Args: { "p_id": string,"p_table": string,"p_where": string }; Returns: number
                           },
"weighing_lot_indicators":
{ Args: { "p_category_id"?: string,"p_end"?: string,"p_farm_id"?: string,"p_lot_id"?: string,"p_start"?: string }; Returns: {
              "avg_gain_kg": number,"avg_weight_kg": number,"farm_name": string,"gmd_kg": number,"gmd_sample": number,"head_count": number,"lot_code": string,"lot_id": string,"weighings": number
            }[]
                           },
"weight_distribution":
{ Args: { "p_category_id"?: string,"p_farm_id"?: string,"p_lot_id"?: string }; Returns: {
              "range_label": string,"range_order": number,"total": number
            }[]
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
