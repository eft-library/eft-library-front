export interface DrawingStroke {
  color: string;
  erase: boolean;
  points: { lat: number; lng: number }[];
  width: number;
  zoom: number;
  layer_id?: string | null;
}

export interface DrawingVersion {
  version: number;
  update_time: string | null;
}

export interface PersonalDrawing extends DrawingVersion {
  strokes: DrawingStroke[];
}

export interface PartyDrawing extends DrawingStroke {
  id: string;
  room_id: string;
  map_id: string;
  floor_id: string;
  created_by_member_id: string;
}
