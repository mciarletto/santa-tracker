import json, csv
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
# name, country, lat, lon, tz, landmark
C = [
("Kiritimati","Kiribati",1.87,-157.4,"Pacific/Kiritimati",""),
("Apia","Samoa",-13.83,-171.77,"Pacific/Apia",""),
("Nuku'alofa","Tonga",-21.14,-175.2,"Pacific/Tongatapu",""),
("Auckland","New Zealand",-36.85,174.76,"Pacific/Auckland","Sky Tower"),
("Wellington","New Zealand",-41.29,174.78,"Pacific/Auckland",""),
("Christchurch","New Zealand",-43.53,172.64,"Pacific/Auckland",""),
("Suva","Fiji",-18.14,178.44,"Pacific/Fiji",""),
("Sydney","Australia",-33.87,151.21,"Australia/Sydney","Opera House"),
("Melbourne","Australia",-37.81,144.96,"Australia/Melbourne",""),
("Brisbane","Australia",-27.47,153.03,"Australia/Brisbane",""),
("Adelaide","Australia",-34.93,138.6,"Australia/Adelaide",""),
("Perth","Australia",-31.95,115.86,"Australia/Perth",""),
("Port Moresby","Papua New Guinea",-9.44,147.18,"Pacific/Port_Moresby",""),
("Tokyo","Japan",35.68,139.69,"Asia/Tokyo","Mt. Fuji"),
("Sapporo","Japan",43.06,141.35,"Asia/Tokyo",""),
("Osaka","Japan",34.69,135.5,"Asia/Tokyo",""),
("Seoul","South Korea",37.57,126.98,"Asia/Seoul",""),
("Beijing","China",39.9,116.4,"Asia/Shanghai","Great Wall"),
("Shanghai","China",31.23,121.47,"Asia/Shanghai",""),
("Hong Kong","China",22.32,114.17,"Asia/Hong_Kong",""),
("Taipei","Taiwan",25.03,121.57,"Asia/Taipei",""),
("Manila","Philippines",14.6,120.98,"Asia/Manila",""),
("Singapore","Singapore",1.35,103.82,"Asia/Singapore",""),
("Bangkok","Thailand",13.76,100.5,"Asia/Bangkok",""),
("Hanoi","Vietnam",21.03,105.85,"Asia/Bangkok",""),
("Jakarta","Indonesia",-6.21,106.85,"Asia/Jakarta",""),
("Dhaka","Bangladesh",23.81,90.41,"Asia/Dhaka",""),
("Kathmandu","Nepal",27.72,85.32,"Asia/Kathmandu","Mt. Everest"),
("Delhi","India",28.61,77.21,"Asia/Kolkata","Taj Mahal"),
("Mumbai","India",19.08,72.88,"Asia/Kolkata",""),
("Chennai","India",13.08,80.27,"Asia/Kolkata",""),
("Colombo","Sri Lanka",6.93,79.86,"Asia/Colombo",""),
("Tashkent","Uzbekistan",41.3,69.24,"Asia/Tashkent",""),
("Karachi","Pakistan",24.86,67.0,"Asia/Karachi",""),
("Dubai","UAE",25.2,55.27,"Asia/Dubai","Burj Khalifa"),
("Tehran","Iran",35.69,51.39,"Asia/Tehran",""),
("Moscow","Russia",55.76,37.62,"Europe/Moscow","St. Basil's"),
("Istanbul","Turkey",41.01,28.98,"Europe/Istanbul",""),
("Nairobi","Kenya",-1.29,36.82,"Africa/Nairobi","Kilimanjaro"),
("Jerusalem","Israel",31.77,35.21,"Asia/Jerusalem",""),
("Cairo","Egypt",30.04,31.24,"Africa/Cairo","Pyramids"),
("Athens","Greece",37.98,23.73,"Europe/Athens",""),
("Helsinki","Finland",60.17,24.94,"Europe/Helsinki",""),
("Kyiv","Ukraine",50.45,30.52,"Europe/Kyiv",""),
("Johannesburg","South Africa",-26.2,28.05,"Africa/Johannesburg",""),
("Cape Town","South Africa",-33.92,18.42,"Africa/Johannesburg","Table Mountain"),
("Stockholm","Sweden",59.33,18.07,"Europe/Stockholm",""),
("Oslo","Norway",59.91,10.75,"Europe/Oslo",""),
("Copenhagen","Denmark",55.68,12.57,"Europe/Copenhagen",""),
("Berlin","Germany",52.52,13.4,"Europe/Berlin","Brandenburg Gate"),
("Amsterdam","Netherlands",52.37,4.9,"Europe/Amsterdam","Windmills"),
("Paris","France",48.86,2.35,"Europe/Paris","Eiffel Tower"),
("Rome","Italy",41.9,12.5,"Europe/Rome","Colosseum"),
("Madrid","Spain",40.42,-3.7,"Europe/Madrid",""),
("Lagos","Nigeria",6.52,3.38,"Africa/Lagos",""),
("Reykjavik","Iceland",64.15,-21.94,"Atlantic/Reykjavik",""),
("London","UK",51.51,-0.13,"Europe/London","Big Ben"),
("Dublin","Ireland",53.35,-6.26,"Europe/Dublin",""),
("Lisbon","Portugal",38.72,-9.14,"Europe/Lisbon",""),
("Dakar","Senegal",14.72,-17.47,"Africa/Dakar",""),
("Rio de Janeiro","Brazil",-22.91,-43.17,"America/Sao_Paulo","Christ the Redeemer"),
("Sao Paulo","Brazil",-23.55,-46.63,"America/Sao_Paulo",""),
("Buenos Aires","Argentina",-34.6,-58.38,"America/Argentina/Buenos_Aires",""),
("Nuuk","Greenland",64.18,-51.69,"America/Nuuk",""),
("St. John's","Canada",47.56,-52.71,"America/St_Johns",""),
("Halifax","Canada",44.65,-63.58,"America/Halifax",""),
("San Juan","Puerto Rico",18.47,-66.11,"America/Puerto_Rico",""),
("Santiago","Chile",-33.45,-70.67,"America/Santiago",""),
("Caracas","Venezuela",10.48,-66.9,"America/Caracas",""),
("Boston","USA",42.36,-71.06,"America/New_York",""),
("New York","USA",40.71,-74.0,"America/New_York","Statue of Liberty"),
("Philadelphia","USA",39.95,-75.17,"America/New_York",""),
("Washington DC","USA",38.9,-77.04,"America/New_York","Capitol"),
("Toronto","Canada",43.65,-79.38,"America/Toronto","CN Tower"),
("Atlanta","USA",33.75,-84.39,"America/New_York",""),
("Miami","USA",25.76,-80.19,"America/New_York",""),
("Lima","Peru",-12.05,-77.04,"America/Lima","Machu Picchu"),
("Bogota","Colombia",4.71,-74.07,"America/Bogota",""),
("Havana","Cuba",23.11,-82.37,"America/Havana",""),
("Chicago","USA",41.88,-87.63,"America/Chicago",""),
("Houston","USA",29.76,-95.37,"America/Chicago",""),
("Mexico City","Mexico",19.43,-99.13,"America/Mexico_City","Pyramid of the Sun"),
("Winnipeg","Canada",49.9,-97.14,"America/Winnipeg",""),
("Dallas","USA",32.78,-96.8,"America/Chicago",""),
("Denver","USA",39.74,-104.99,"America/Denver","Rocky Mountains"),
("Phoenix","USA",33.45,-112.07,"America/Phoenix","Grand Canyon"),
("Calgary","Canada",51.05,-114.07,"America/Edmonton",""),
("Seattle","USA",47.61,-122.33,"America/Los_Angeles","Space Needle"),
("San Francisco","USA",37.77,-122.42,"America/Los_Angeles","Golden Gate"),
("Los Angeles","USA",34.05,-118.24,"America/Los_Angeles","Hollywood Sign"),
("Vancouver","Canada",49.28,-123.12,"America/Vancouver",""),
("Anchorage","USA",61.22,-149.9,"America/Anchorage",""),
("Honolulu","USA",21.31,-157.86,"Pacific/Honolulu",""),
]
def off(tz):
    d=datetime(2026,12,25,1,30,tzinfo=ZoneInfo(tz)); return d.utcoffset()
bands={}
for c in C: bands.setdefault(off(c[4]),[]).append(c)
stops=[]
import math
def dist(a,b):
    la1,lo1,la2,lo2=map(math.radians,(a[0],a[1],b[0],b[1]))
    return math.acos(min(1,math.sin(la1)*math.sin(la2)+math.cos(la1)*math.cos(la2)*math.cos(lo1-lo2)))
prev=(90.0,180.0)  # start at North Pole, dateline
for i,(o,cs) in enumerate(sorted(bands.items(),key=lambda x:-x[0])):
    rem=cs[:]; order=[]
    while rem:
        nxt=min(rem,key=lambda c:dist(prev,(c[2],c[3]))); rem.remove(nxt); order.append(nxt); prev=(nxt[2],nxt[3])
    cs=order
    n=len(cs)
    for j,c in enumerate(cs):
        mins = 60 + (60*(j+0.5)/n)  # spread 1:00-2:00 local
        local=datetime(2026,12,25,0,0)+timedelta(minutes=mins)
        utc=(local - o)
        stops.append(dict(name=c[0],country=c[1],lat=c[2],lon=c[3],tz=c[4],landmark=c[5],
            utc=utc.strftime("%Y-%m-%dT%H:%M:00Z"),local=local.strftime("%-I:%M %p"),
            eastern=(utc-timedelta(hours=5)).strftime("%a %-I:%M %p")))
stops.sort(key=lambda s:s["utc"])
json.dump(stops,open("/tmp/site/data/route.json","w"),indent=1)
with open("/mnt/project-files/santa-tracker/route.md","w") as f:
    f.write("# Santa's route (draft)\n\nRule: each city gets Santa between 1:00 and 2:00 AM local time on Dec 25. Times in the last column are Eastern.\n\n| # | City | Landmark | Local arrival | Eastern time |\n|---|---|---|---|---|\n")
    for k,s in enumerate(stops,1):
        f.write(f"| {k} | {s['name']}, {s['country']} | {s['landmark']} | {s['local']} | {s['eastern']} |\n")
print(len(stops)); print(open("/mnt/project-files/santa-tracker/route.md").read())
