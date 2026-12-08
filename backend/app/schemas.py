from pydantic import BaseModel
from typing import List, Dict, Any, Optional
 

 
from pydantic import BaseModel
from typing import Optional

class ForecastRequest(BaseModel):
    model: Optional[str] = "LSTM"
    horizon: Optional[int] = 30
    city: Optional[str] = None
    station: Optional[str] = None

from typing import List, Optional
from pydantic import BaseModel

class ForecastResponse(BaseModel):
    dates: List[str]
    predicted: List[float]
    model: Optional[str] = "LSTM"
    horizon: Optional[int] = 30



class AnomalyItem(BaseModel):
    station: str
    date: str
    value: float
    reason: str
