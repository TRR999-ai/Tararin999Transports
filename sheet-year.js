/* Transport sheet (งาน + น้ำมัน): one Google Sheets file per year. Tabs carry the
 * month only ("01", "01tr"), so the year of the date being shown picks the file.
 *
 *   2026 (2569OHM)   read straight from Google (gviz), the file is link-shared.
 *   2027 on          private files, read through trip_api.gs with the token that
 *                    the เพิ่มเที่ยว page keeps on this device.
 *
 * The ids of the private files are ONLY in TRIP_FILES of trip_api.gs. Never put
 * them here: this source is public, and the Fleet GAS opens any id it is given.
 * New year: add the file to TRIP_FILES and the year to TRR_API_YEARS.
 *
 * Fleet_Status (truck status + portal profiles) is NOT per year: it stays in the
 * 2026 file, where the Fleet GAS web app writes it.
 */
var TRR_SHEET_2026='1HC2aGOvAUx-s82kBi2cMU-8U3k4POiqn7IXYeWr-C4c';
var TRR_API_YEARS=[2027];
// "trip api" web app deployment of the trip sheet's bound project (trip_api.gs).
var TRR_TRIP_API='https://script.google.com/macros/s/AKfycbyz6xYTfA_pi2K2KXcFSUzq-CAoyOKq4bqOoouT66Ncey1T1QeBTaHbUfTVB6-iIagg/exec';
function trrTripApi(){return localStorage.getItem('addtrip_url')||TRR_TRIP_API;}

function trrIsApiYear(year){return TRR_API_YEARS.indexOf(year)>=0;}
function trrHasYear(year){return year===2026||trrIsApiYear(year);}
function _trrErr(code){var e=new Error(code);e.code=code;return e;}

// One tab as a gviz table {cols:[{label}],rows:[{c:[{v}]}]}. Rejects when it could
// not be read. A tab that does not exist: 2027 on gives an empty table; 2026 gives
// the file's first tab (gviz does that), so callers check the dates.
function trrSheetTab(year,tab){
  if(trrIsApiYear(year))return _trrPost({action:'sheetTab',year:year,tab:tab}).then(function(j){return j.table;});
  if(year!==2026)return Promise.reject(_trrErr('year'));
  return new Promise(function(resolve,reject){
    var cb='gv_'+Date.now()+'_'+Math.random().toString(36).slice(2);
    var s=document.createElement('script'),t=setTimeout(function(){clean();reject(_trrErr('timeout'));},15000);
    function clean(){clearTimeout(t);delete window[cb];if(s.parentNode)s.parentNode.removeChild(s);}
    window[cb]=function(d){clean();if(d&&d.table)resolve(d.table);else reject(_trrErr('answer'));};
    s.onerror=function(){clean();reject(_trrErr('network'));};
    s.src='https://docs.google.com/spreadsheets/d/'+TRR_SHEET_2026+'/gviz/tq?tqx=out:json;responseHandler:'+cb+'&sheet='+encodeURIComponent(tab)+'&_cb='+Date.now();
    document.head.appendChild(s);
  });
}
// Names of the readable tabs of a private year.
function trrSheetList(year){return _trrPost({action:'sheetList',year:year}).then(function(j){return j.sheets;});}

// POST as text/plain: no CORS preflight. The token goes in the body, never in the address.
function _trrPost(body){
  var tok=localStorage.getItem('addtrip_token');
  if(!tok)return Promise.reject(_trrErr('notoken'));
  body.token=tok;
  return new Promise(function(resolve,reject){
    var t=setTimeout(function(){reject(_trrErr('timeout'));},40000);
    fetch(trrTripApi(),{method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'text/plain;charset=utf-8'}})
      .then(function(r){return r.text();}).then(function(x){
        var j;try{j=JSON.parse(x);}catch(e){throw _trrErr('answer');}
        if(!j.ok)throw _trrErr(j.error==='unknown action'?'old':(j.error||'answer'));
        clearTimeout(t);resolve(j);
      }).catch(function(e){clearTimeout(t);reject(e.code?e:_trrErr('network'));});
  });
}
// Trying again does not help for these.
function trrFinalErr(e){return !!e&&['notoken','token','old','year'].indexOf(e.code)>=0;}
function trrErrText(e){
  var c=e&&e.code;
  if(c==='notoken')return 'เครื่องนี้ยังไม่ได้ใส่ token: ใส่ที่หน้าเพิ่มเที่ยว > ตั้งค่าการเชื่อมต่อ';
  if(c==='token')return 'Token ไม่ตรง: แก้ที่หน้าเพิ่มเที่ยว > ตั้งค่าการเชื่อมต่อ';
  if(c==='old')return 'Apps Script ยังเป็น trip_api.gs เวอร์ชันเก่า';
  if(c==='year')return 'ยังไม่มีไฟล์ชีตของปีนี้';
  if(!c||c==='network'||c==='timeout'||c==='answer')return 'ดึงข้อมูลจากชีทไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่';
  return c;
}
