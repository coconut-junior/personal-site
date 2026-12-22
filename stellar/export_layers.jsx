var gSettings = new Object();
var currentSettingsFile = File(File($.fileName).path + '/export_layers.ini');
currentSettingsFile.hidden = true;

function exportLayersIndividually() {
  var doc = app.activeDocument;
  var myPDFExportPreset = app.pdfExportPresets.item('[High Quality Print]');

  // Create dialog window
  // Increase the height (last value) from 250 to, for example, 300
  var win = new Window('dialog', 'Export Layers');
  win.alignChildren = 'left';

  var g1 = win.add('group');

  // Format selection dropdown
  g1.add('statictext', undefined, 'Export Format:');
  var formatDropdown = g1.add('dropdownlist', undefined);
  formatDropdown.add('item', 'PDF');
  formatDropdown.add('item', 'JPG');
  formatDropdown.add('item', 'PNG');
  formatDropdown.selection = 0;

  var dimensionsCheckbox = win.add(
    'checkbox',
    undefined,
    'Include dimensions in filename',
  );

  var includePageCheckbox = win.add(
    'checkbox',
    undefined,
    'Include page number in filename',
  );

  // Locked layers option
  var lockedCheckbox = win.add(
    'checkbox',
    undefined,
    'Change visibility of locked layers',
  );

  if (currentSettingsFile.exists) {
    currentSettingsFile.open('r');
    gSettings = eval(currentSettingsFile.read());
    currentSettingsFile.close();
  }
  if (gSettings.includeDimensions) {
    dimensionsCheckbox.value = gSettings.includeDimensions;
  }
  if (gSettings.includePageNumber) {
    includePageCheckbox.value = gSettings.includePageNumber;
  }
  if (gSettings.lockedLayers) {
    lockedCheckbox.value = gSettings.lockedLayers;
  }

  var g2 = win.add('group');

  // Folder selection
  g2.add('statictext', undefined, 'Export Folder:');
  try {
    var pathText = g2.add(
      'edittext',
      [150, 50, 350, 75],
      doc.filePath ? doc.filePath.absoluteURI : Folder.desktop.absoluteURI,
    );
  } catch (e) {
    alert('Please save your document first, then run the script again');
    exit();
  }

  pathText.enabled = false;
  var browseButton = g2.add('button', undefined, 'Browse...');

  var buttonGroup = win.add('group');
  buttonGroup.orientation = 'row';
  buttonGroup.alignChildren = 'center';

  // Dialog buttons
  var okButton = buttonGroup.add('button', [150, 140, 250, 170], 'OK');
  var cancelButton = buttonGroup.add('button', [260, 140, 360, 170], 'Cancel');

  // Handle folder selection
  browseButton.onClick = function () {
    var folder = Folder.selectDialog('Select Export Folder');
    if (folder) pathText.text = folder.absoluteURI;
  };

  // Show dialog and wait for user input
  win.center();
  if (win.show() === 1) {
    win.close();

    //write config
    gSettings.lockedLayers = lockedCheckbox.value;
    gSettings.includeDimensions = dimensionsCheckbox.value;
    gSettings.includePageNumber = includePageCheckbox.value;
    currentSettingsFile.open('w');
    currentSettingsFile.write(gSettings.toSource());
    currentSettingsFile.close();

    var progressDlg = new Window('palette', 'Progress', undefined, {
      closeButton: false,
    });
    var status = progressDlg.add('statictext');
    status.preferredSize = [400, -1];
    var pb = progressDlg.add('progressbar', undefined, 0, 100);
    pb.preferredSize = [400, -1];
    pb.maxvalue = doc.pages.length * doc.layers.length;
    progressDlg.show();

    var exportFormat = formatDropdown.selection.text.toUpperCase();
    var folderPath = new Folder(
      decodeURI(pathText.text.replace('file://', '')),
    );
    var changeLockedVisibility = lockedCheckbox.value;

    // Save original layer states
    var originalVisibility = [];
    var originalLocked = [];
    for (var i = 0; i < doc.layers.length; i++) {
      originalVisibility[i] = doc.layers[i].visible;
      originalLocked[i] = doc.layers[i].locked;
    }

    // Create export folder if needed
    if (!folderPath.exists) folderPath.create();

    var originalPdfPageRange = app.pdfExportPreferences.pageRange;
    var originalJpgPageString = app.jpegExportPreferences.pageString;
    var originalJpgExportRange = app.jpegExportPreferences.jpegExportRange;
    var originalPngPageString = app.pngExportPreferences.pageString;
    var originalPngExportRange = app.pngExportPreferences.pngExportRange;
    var originalJpgExportingSpread = app.jpegExportPreferences.exportingSpread;
    var originalPngExportingSpread = app.pngExportPreferences.exportingSpread;

    try {
      // Process each page and layer
      for (var pageIndex = 0; pageIndex < doc.pages.length; pageIndex++) {
        var page = doc.pages[pageIndex];
        var appendText = '';
        if (dimensionsCheckbox.value) {
          var bounds = page.bounds;
          var pageWidth = bounds[3] - bounds[1];
          var pageHeight = bounds[2] - bounds[0];
          appendText = '_' + pageWidth + 'x' + pageHeight;
        }

        for (var i = 0; i < doc.layers.length; i++) {
          ++pb.value;
          var layer = doc.layers[i];
          status.text =
            'Exporting ' + layer.name + ' on page ' + page.name + '...';

          // Skip locked layers if not allowed to change
          if (layer.locked && !changeLockedVisibility) continue;

          // Set layer visibility
          for (var j = 0; j < doc.layers.length; j++) {
            var currentLayer = doc.layers[j];
            if (j === i) {
              currentLayer.visible = true;
            } else {
              if (!currentLayer.locked || changeLockedVisibility) {
                currentLayer.visible = false;
              }
            }
          }

          // Export file
          var fileName = layer.name.replace(/[^a-z0-9-]/gi, '_');
          if (includePageCheckbox.value) {
            fileName = fileName + '_' + (pageIndex + 1);
          }

          fileName = fileName + appendText + '.' + exportFormat.toLowerCase();

          var saveFile = new File(folderPath.fsName + '/' + fileName);

          if (exportFormat == 'PDF') {
            app.pdfExportPreferences.pageRange = page.name;
            doc.exportFile(
              ExportFormat.PDF_TYPE,
              saveFile,
              false,
              myPDFExportPreset,
            );
          } else if (exportFormat == 'JPG') {
            app.jpegExportPreferences.jpegExportRange =
              ExportRangeOrAllPages.EXPORT_RANGE;
            app.jpegExportPreferences.pageString = page.name;
            app.jpegExportPreferences.exportingSpread = false;
            doc.exportFile(ExportFormat.JPG, saveFile);
          } else if (exportFormat == 'PNG') {
            app.pngExportPreferences.pngExportRange =
              ExportRangeOrAllPages.EXPORT_RANGE;
            app.pngExportPreferences.pageString = page.name;
            app.pngExportPreferences.exportingSpread = false;
            doc.exportFile(ExportFormat.PNG_FORMAT, saveFile);
          }
        }
      }
    } finally {
      app.pdfExportPreferences.pageRange = originalPdfPageRange;
      app.jpegExportPreferences.pageString = originalJpgPageString;
      app.jpegExportPreferences.jpegExportRange = originalJpgExportRange;
      app.pngExportPreferences.pageString = originalPngPageString;
      app.pngExportPreferences.pngExportRange = originalPngExportRange;
      app.jpegExportPreferences.exportingSpread = originalJpgExportingSpread;
      app.pngExportPreferences.exportingSpread = originalPngExportingSpread;

      // Restore original layer states
      for (var i = 0; i < doc.layers.length; i++) {
        doc.layers[i].visible = originalVisibility[i];
        doc.layers[i].locked = originalLocked[i];
      }
      progressDlg.close();
    }

    alert('Exported layers to:\n' + folderPath.fsName);
  }
}

// Run the script
exportLayersIndividually();
