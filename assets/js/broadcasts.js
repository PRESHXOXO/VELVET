// Station names and sources from https://www.181.fm/codes
export const stations = [
 ['90srnb','90’s R&B','R&B & soul','90s RnB'],
 ['power','Power 181','Pop & hits','Top 40'],
 ['jazzmix','Jazz Mix','Jazz & blues','Jazz'],
 ['oldschool','Old School','R&B & soul','Classic hip-hop / RnB'],
 ['eagle','The Eagle','Rock','Classic rock'],
 ['chilled','Chilled Out','Dance & chill','Downtempo'],
 ['rnb','True R&B','R&B & soul','Contemporary RnB'],
 ['kickincountry','Kickin’ Country','Country','Country'],
 ['energy98','Energy 98','Dance & chill','Dance'],
 ['soul','Soul','R&B & soul','Soul classics'],
 ['awesome80s','Awesome 80’s','Pop & hits','80s pop'],
 ['90salt','90’s Alternative','Rock','90s alternative'],
 ['beat','The Beat','R&B & soul','Hip-hop / RnB'],
 ['frontporch','Front Porch','Country','Bluegrass'],
 ['technoclub','Techno Club','Dance & chill','Electronic'],
 ['blues','True Blues','Jazz & blues','Blues'],
 ['classical','Classical Music','Classical','Classical'],
 ['90sdance','90’s Dance','Dance & chill','90s club']
].map(([id,name,group,genre],i)=>({id,name,group,genre,i}));
