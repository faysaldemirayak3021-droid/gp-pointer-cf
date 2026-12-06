// Google Sheets > Uzantılar > Apps Script içine yapıştırın. Betik Özellikleri'ne API_SECRET ekleyin.
const H = ['Sipariş numarası','Sipariş tarihi','Sipariş saati','Ad soyad','Telefon','E-posta','İl','İlçe','Açık adres','Ürün/paket','Adet','Birim fiyat','Toplam tutar','Kargo ücreti','Ödeme yöntemi','Ödeme durumu','Sipariş durumu','Reklam kaynağı','UTM source','UTM campaign','UTM content','UTM medium','Sipariş notu'];
const K = ['orderNo','date','time','name','phone','email','city','district','address','pkg','qty','unitPrice','total','shipping','payMethod','payStatus','status','source','utmSource','utmCampaign','utmContent','utmMedium','note'];
const STATUSES = ['Teyit Bekliyor','Arandı','Onaylandı','Ödeme Bekliyor','Ödendi','Ödeme Başarısız','Ulaşılamadı','İptal Edildi','Kargoda','Teslim Edildi','İade'];
function out(o){ return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function doPost(e){
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.secret !== PropertiesService.getScriptProperties().getProperty('API_SECRET')) return out({ok:false,error:'yetkisiz'});
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    if (sh.getLastRow() === 0) {
      sh.appendRow(H);
      sh.getRange(2,17,1000,1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(STATUSES,true).build());
    }
    const rows = sh.getDataRange().getValues();
    if (d.action === 'create') {
      const o = d.order, cache = CacheService.getScriptCache(), key = 'd_' + o.phone + '_' + o.pkg;
      if (rows.some((r, n) => n > 0 && r[0] === o.orderNo)) return out({ok:true,duplicate:true,same:true});
      if (cache.get(key)) return out({ok:true,duplicate:true});
      sh.appendRow(K.map(k => k === 'phone' ? "'" + o[k] : o[k]));
      cache.put(key,'1',600);
      return out({ok:true});
    }
    const i = rows.findIndex((r,n) => n > 0 && r[0] === d.orderNo);
    if (i < 0) return out({ok:false,error:'sipariş yok'});
    if (d.action === 'status') return out({ok:true,payStatus:rows[i][15],total:rows[i][12]});
    if (d.action === 'update') {
      if (d.onlyIfPending && rows[i][15] !== 'Ödeme Bekliyor') return out({ok:true,ignored:true});
      Object.keys(d.fields).forEach(k => sh.getRange(i+1, K.indexOf(k)+1).setValue(d.fields[k]));
      return out({ok:true});
    }
    return out({ok:false,error:'bilinmeyen işlem'});
  } catch (err) { return out({ok:false,error:String(err)}); } finally { lock.releaseLock(); }
}
