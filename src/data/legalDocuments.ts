export interface LegalDocumentBlock {
  type: 'heading' | 'subheading' | 'paragraph' | 'bullets';
  text?: string;
  items?: string[];
}

export interface LegalDocument {
  id: string;
  optionTitle: string;
  documentTitle: string;
  pdfPath: string;
  pdfFileName: string;
  blocks: LegalDocumentBlock[];
}

export const LEGAL_DOCUMENTS: LegalDocument[] = [
  {
    id: 'declaracion-terminos-y-condiciones',
    optionTitle: 'Declaración de Términos y Condiciones',
    documentTitle: 'DECLARACIÓN DE TÉRMINOS Y CONDICIONES',
    pdfPath: '/assets/aistudio/DECLARACI_N_DE_T_RMINOS_Y_CONDICIONES_ab34ccf3.pdf',
    pdfFileName: 'DECLARACION_DE_TERMINOS_Y_CONDICIONES.pdf',
    blocks: [
      {
        type: 'paragraph',
        text: 'El acceso y uso de este sitio web se rige por los “términos y condiciones” descritos a continuación, así como por la legislación que se aplique en la República del Perú. En consecuencia, todas las visitas y todos los contratos y transacciones que realice un cliente, denominado en adelante "EL CLIENTE", en este sitio, así como sus efectos jurídicos, quedarán regidos por estas reglas y sometidas a esa legislación.',
      },
      {
        type: 'paragraph',
        text: 'Los términos y condiciones contenidos en este instrumento se aplicarán y se entenderá que forman parte de todos los actos y contratos que se ejecuten o celebren mediante los sistemas de oferta y comercialización comprendidos en este sitio Web, entre los clientes de este sitio y AROMI DI LUSSO, a quien se le denominará en delante de forma indistinta como “la empresa” o "la empresa proveedora", según convenga al sentido del texto.',
      },
      {
        type: 'paragraph',
        text: 'AROMI DI LUSSO, es una tienda virtual, especializada en la venta de productos del rubro belleza, tales como fragancias inspiradas en los perfumes de marcas internacionales, llevando ahora sus productos a sus clientes a través de la venta online, conforme se especifica en las condiciones que se establecen en el presente documento.',
      },
      {
        type: 'paragraph',
        text: 'En ese sentido, con el presente documentos se enuncian detalladamente los términos y condiciones generales y las políticas de privacidad aplicables al acceso y uso de los servicios ofrecidos por la empresa AROMI DI LUSSO dentro de su portal web www.aromidilusso.com , (en adelante el Sitio), u otros dominios relacionados, donde estos Términos y Condiciones se encuentren.',
      },
      {
        type: 'paragraph',
        text: 'Cualquier visitante que desee acceder y/o suscribirse y/o usar el Sitio o los servicios que ésta brinda, podrá realizarlo sujetándose a los Términos y Condiciones Generales y a las Políticas de Privacidad, junto con todas las demás políticas y principios que rigen a AROMI DI LUSSO y que son incorporados al presente directamente o por referencia o que son explicados y/o detallados en otras secciones del Sitio, asimismo, se aplicarán y se entenderán como parte integral de todos los actos y contratos que se ejecuten o celebren mediante los sistemas de oferta y comercialización comprendidos en este Sitio entre los Clientes y AROMI DI LUSSO, y por cualquiera de las otras sociedades o empresas que sean filiales o vinculadas a ella, y que hagan uso de este sitio, en consecuencia, cualquier visitante que acceda y/o suscriba y/o utilice el Sitio, por el solo hecho de realizar cualquiera de tales actos, queda sujeto a los Términos y Condiciones Generales y las Políticas de Privacidad.',
      },
      {
        type: 'paragraph',
        text: 'En ese sentido, la aceptación de los Términos y Condiciones y de las Políticas de Privacidad será obligatoria y vinculante, caso contrario, se entenderá como una transacción comercial incompleta.',
      },
      {
        type: 'paragraph',
        text: 'Asimismo, para el uso de los servicios que ofrece AROMI DI LUSSO, el Cliente deberá leer, entender y aceptar todas las condiciones establecidas, así como en los demás documentos incorporados a los mismos por referencia, previo a su registro y/o a la adquisición de productos y/o entrega de cualquier dato con cualquier fin.',
      },
      {
        type: 'paragraph',
        text: 'La contratación de los servicios que ofrece AROMI DI LUSSO a través del Sitio, sólo se podrá efectuar con personas que tengan capacidad legal para contratar. No podrán utilizar los servicios las personas que no tengan esa capacidad entre estos, los menores de edad o Clientes de www.aromidilusso.com que hayan sido suspendidos temporalmente o inhabilitados definitivamente, caso contrario, será responsabilidad de los padres, tutores, encargados o curadores, y por tanto se considerarán realizados por éstos en ejercicio de la representación legal con la que cuentan.',
      },
      {
        type: 'heading',
        text: 'DECLARACIÓN DE CONDICIÓN DE CLIENTE',
      },
      {
        type: 'paragraph',
        text: 'Para obtener la condición de Cliente Autorizado, será obligatorio para el visitante completar todos los espacios del formulario de registro con datos válidos de esta manera podrá acceder a las promociones y a la adquisición de productos y/o servicios ofrecidos en el Sitio.',
      },
      {
        type: 'paragraph',
        text: 'El Cliente de AROMI DI LUSSO deberá completar el formulario de registro con su información personal de manera exacta, precisa y verdadera (Datos Personales) asumiendo el compromiso de actualizarlos conforme resulte necesario.',
      },
      {
        type: 'paragraph',
        text: 'AROMI DI LUSSO podrá utilizar diversos medios para identificar a sus Clientes, sin embargo, AROMI DI LUSSO NO SE RESPONSABILIZA por la certeza de los Datos Personales provistos por sus Clientes. Los Clientes garantizan y responden, en cualquier caso, por la exactitud, veracidad, vigencia y autenticidad de los Datos Personales ingresados.',
      },
      {
        type: 'paragraph',
        text: 'El Cliente sólo podrá ser titular de una (01) cuenta AROMI DI LUSSO, no pudiendo abrir otras cuentas con distinta información de correo electrónico o falsificando, modificando y/o alterando sus datos personales de cualquier manera posible, caso contrario, AROMI DI LUSSO tendrá el derecho inapelable de dar por terminados los créditos, no hacer efectiva las promociones, dar de baja las cuentas y hasta de perseguir judicialmente a los infractores.',
      },
      {
        type: 'paragraph',
        text: 'AROMI DI LUSSO se reserva el derecho de solicitar algún comprobante y/o dato adicional a efectos de corroborar los Datos Personales, así como de suspender temporal o definitivamente a aquellos Clientes cuyos datos no hayan podido ser confirmados. En estos casos de inhabilitación, AROMI DI LUSSO podrá dar de baja la compra efectuada, sin que ello genere derecho alguno a resarcimiento, pago y/o indemnización.',
      },
      {
        type: 'paragraph',
        text: 'AROMI DI LUSSO no asumirá alguna responsabilidad frente al respectivo Cliente por causa de dar por terminados los créditos y no hacer efectiva las promociones, sin reserva, excepción, exclusión ni limitación alguna.',
      },
      {
        type: 'paragraph',
        text: 'Concluido el registro, el Cliente dispondrá de su dirección de email y una clave secreta que le permitirá el acceso personalizado, confidencial y seguro. En caso de poseer estos datos, el Cliente tendrá la posibilidad de cambiar la Clave de acceso para lo cual deberá sujetarse al procedimiento establecido.',
      },
      {
        type: 'paragraph',
        text: 'El Cliente será responsable de mantener la confidencialidad de su Clave de acceso, asumiendo íntegramente la responsabilidad por el mantenimiento de la confidencialidad de su Clave secreta registrada en este sitio web.',
      },
      {
        type: 'paragraph',
        text: 'AROMI DI LUSSO queda expresa, incondicional e irrevocablemente exceptuada y exonerada de toda responsabilidad por el uso indebido y/o fraudulento que el Cliente o cualquier tercero pudiera efectuar con la Clave, incluyendo los casos de suplantaciones, robo o cualquier uso delictivo o irregular de la Clave.',
      },
      {
        type: 'paragraph',
        text: 'AROMI DI LUSSO sin manifestar causa alguna y en el momento que lo considere oportuno, podrá efectuar la modificación parcial o total de las Declaración de Términos y Condiciones Generales.',
      },
      {
        type: 'paragraph',
        text: 'Las modificaciones efectuadas o introducidas entrarán en vigor a los 08 (ocho) días de su publicación. Dentro de los 4 (cuatro) días siguientes a la publicación de las modificaciones introducidas, el Cliente deberá comunicar por e-mail si acepta las mismas y en caso no se encuentre de acuerdo con estas podrá solicitar dar de baja su cuenta; de no realizarlo, se entenderá que el Cliente acepta los nuevos términos y el contrato continuará vinculando a ambas partes.',
      },
      {
        type: 'paragraph',
        text: 'Los productos y servicios ofrecidos en el Sitio, salvo que se señale una forma diferente para casos particulares u ofertas de determinados bienes o servicios, sólo pueden ser pagados con los medios que en cada caso específicamente se indiquen. El uso de tarjetas de crédito se sujetará a lo establecido en estos Términos y Condiciones y en relación con su emisor y a lo pactado en los respectivos Contratos de Apertura y Reglamento de Uso.',
      },
      {
        type: 'heading',
        text: 'DECLARACIÓN DE MÉTODOS DE PAGOS A UTILIZARSE EN ESTE SITIO',
      },
      {
        type: 'paragraph',
        text: 'Los productos y servicios ofrecidos en este sitio, salvo que se señale una forma diferente de pago para casos particulares u ofertas de determinados bienes o servicios, podrán ser cancelados utilizando los siguientes medios de pago permitidos en este sitio:',
      },
      {
        type: 'bullets',
        items: [
          'Tarjetas de crédito Visa, Master Card, Diners y AMEX, emitidas en Perú o en el extranjero siempre que mantengan un contrato vigente para tales efectos con la empresa oferente. El uso de las tarjetas singularizadas precedentemente, se sujetará a lo establecido en estos Términos y Condiciones y en relación con su emisor, y a lo pactado en los respectivos Contratos de Apertura y Reglamento de Uso. En caso de contradicción, predominará lo expresado en ese último instrumento. Tratándose de las tarjetas bancarias aceptadas en este sitio, los aspectos relativos a éstas, tales como la fecha de emisión, caducidad, cupo, bloqueos, clave secreta, plazos para hacer efectivas las devoluciones, extornos o anulaciones etc., se regirán por el respectivo Contrato de Apertura y Reglamento de Uso, de tal forma que AROMI DI LUSSO no tendrá responsabilidad en cualquiera de los aspectos señalados. El sitio podrá indicar determinadas condiciones de compra según el medio de pago que utilice el Cliente.',
        ],
      },
      {
        type: 'heading',
        text: 'DECLARACIÓN DEL PLAZO DE VALIDEZ DE LA OFERTA Y DESPACHO',
      },
      {
        type: 'paragraph',
        text: 'El plazo de vigencia de las ofertas se especificará claramente en cada promoción o en virtud del agotamiento de las cantidades de productos disponibles para esa promoción o mientras la oferta se mantenga disponible, el menor de estos plazos. En caso no se indique la fecha de vencimiento de la oferta, se entenderá que la actividad se extenderá hasta el agotamiento o terminación de los inventarios correspondientes.',
      },
      {
        type: 'paragraph',
        text: 'AROMI DI LUSSO podrá modificar cualquier información contenida en este sitio, incluyendo las relacionadas con mercaderías, servicios, precios, existencias y condiciones, en cualquier momento y sin previo aviso.',
      },
      {
        type: 'paragraph',
        text: 'En caso de existir un error tipográfico en alguno de los precios (ya sea el precio regular o de promoción) de los productos que figuren en la presente página web, y como consecuencia el precio correcto sea mayor al precio erróneo indicado en su pedido de compra (lo que podría afectar nuestro margen como compañía), a nuestra discreción, nos pondremos en contacto con usted antes de que el producto sea enviado para informarle de este hecho. Le solicitaremos que nos indique si desea que procedamos con el envío considerando una nueva compra con el precio correcto, o si prefiere la cancelación de su pedido de compra. En caso de no recibir respuesta por parte del cliente durante las primeras 24 horas, se entenderá que acepta la cancelación del pedido y procederemos automáticamente con la cancelación del pedido, así como con el reembolso del monto pagado.',
      },
      {
        type: 'paragraph',
        text: 'En caso de cancelación de una orden de compra por error tipográfico en el precio de un producto, AROMI DI LUSSO comunicará al cliente las razones específicas que sustentan dicha cancelación, incluyendo la identificación del producto afectado, el precio mostrado en la página web y el precio correcto correspondiente al producto, en caso el cliente haya efectuado el pago de la orden de compra, AROMI DI LUSSO procederá a la devolución total del importe pagado por los medios de identificación registrados por el cliente.',
      },
      {
        type: 'paragraph',
        text: 'Los regalos al igual que las ofertas estarán disponibles según el plazo de vigencia indicada en la promoción o en virtud del agotamiento de las cantidades de productos disponibles para esa promoción debidamente informados al Usuario.',
      },
      {
        type: 'paragraph',
        text: '*Máximo 01 unidad por cliente.',
      },
      {
        type: 'paragraph',
        text: '*Máximo 01 pedido por cliente.',
      },
      {
        type: 'paragraph',
        text: '*Las promociones que tengan descuento en el segundo producto, el descuento se aplica en los productos de menor valor, sobre precios regulares.',
      },
      {
        type: 'paragraph',
        text: 'La determinación del lugar de envío es de exclusiva responsabilidad del Cliente.',
      },
      {
        type: 'paragraph',
        text: 'Los plazos para el despacho y entrega se cuentan desde que AROMI DI LUSSO valida la orden de compra y el medio de pago utilizado, considerándose 72 horas útiles laborables para el cumplimiento de dicho plazo. El cual se cumplirá para aquellos pedidos y validaciones que se den entre el lunes a jueves. Para aquellos pedidos que sean ingresados y/o validados entre el viernes a domingo el plazo se iniciará a contar desde el día lunes. No hay servicio de despacho los días sábados bajo algunas excepciones que considere pertinente AROMI DI LUSSO. Para aquellos pedidos que sean ingresados/validados en días festivos el plazo se iniciará a contar desde el siguiente día laborable. AROMI DI LUSSO podrá comunicar por correo electrónico a los Clientes, los datos para que pueda realizar el seguimiento del estado del envío por Internet.',
      },
      {
        type: 'paragraph',
        text: 'Los costos, restricciones de envío y horario de reparto se especificarán al momento de realizar la compra.',
      },
      {
        type: 'paragraph',
        text: 'AROMI DI LUSSO gestionará el envío al domicilio señalado por el Cliente. La información del lugar de envío es de exclusiva responsabilidad del Cliente. Si la entrega no se pudo efectuar en la primera visita, el transportista dejará un aviso de visita donde se indica la fecha y el detalle de las características físicas del inmueble.',
      },
      {
        type: 'paragraph',
        text: 'Al siguiente día hábil de realizada la primera visita, el pedido del cliente será devuelto al almacén del courier y se programará un segundo envío. En caso de que no se pueda realizar nuevamente la entrega, el pedido será devuelto a los almacenes de AROMI DI LUSSO y la compra será cancelada. En el caso de envíos a provincias, el pedido regresará a la agencia provincial hasta que se realice una nueva programación.',
      },
      {
        type: 'paragraph',
        text: 'El servicio de courier subirá a su plataforma la evidencia de la primera visita de los transportistas. En caso de que el cliente aún desee recibir el pedido, deberá generar una nueva orden de compra, reservándose AROMI DI LUSSO el derecho de cobrar un cargo adicional por el envío. Si el cliente no está disponible, un tercero podrá recibirlo, siempre y cuando este último consigne la relación que mantiene con el cliente, a fin de registrarlo en la mencionada guía.',
      },
      {
        type: 'paragraph',
        text: 'AROMI DI LUSSO ofrece cobertura de despachos a nivel nacional en Perú. En situaciones en las que la ubicación del domicilio del cliente no pueda atenderse debido a estar en una calle o zona de difícil acceso, AROMI DI LUSSO se comunicará con el cliente para gestionar un cambio de domicilio u ofrecer la opción de recoger el producto en punto de encuentro previamente coordinado con el cliente.',
      },
      {
        type: 'paragraph',
        text: 'En el momento de la entrega del producto, se tomará una fotografía tanto de la persona que recibe como del documento de identidad físico. Además, se capturará una imagen del domicilio, dejando de esta manera constancia irrefutable tanto de la entrega del producto como de la conformidad con el mismo.',
      },
      {
        type: 'paragraph',
        text: 'Posterior a la entrega y aceptación del producto, el Cliente no podrá presentar reclamo por daño del producto o faltante del mismo, sólo se atenderán reclamos por temas de garantía o cualquiera descrita dentro de la Política de Cambios y Devoluciones, descritos en los párrafos posteriores y con evidencia de foto o video.',
      },
      {
        type: 'heading',
        text: 'ENTREGA EN PUNTO ACORDADO',
      },
      {
        type: 'paragraph',
        text: 'AROMI DI LUSSO podrá ofrecer, para determinados productos, zonas geográficas y tiendas seleccionadas, la modalidad de ENTREGA EN PUNTO ACORDADO, mediante la cual el Cliente podrá recoger su pedido en el lugar acordado durante el proceso de compra.',
      },
      {
        type: 'paragraph',
        text: 'La disponibilidad de esta modalidad estará sujeta a la cobertura, stock, capacidad operativa de AROMI DI LUSSO. Esta opción, serán informadas al Cliente vía telefónica al número registrado durante el proceso de compra.',
      },
      {
        type: 'paragraph',
        text: 'AROMI DI LUSSO notificará al Cliente, mediante el correo electrónico registrado al momento de la compra, cuando el pedido se encuentre disponible para su entrega o vía telefónica al número registrado. Salvo que se indique un plazo distinto durante el proceso de compra, el pedido estará disponible para entrega dentro de las cuarenta y ocho (48) horas hábiles posteriores a la confirmación del pedido, previa comunicación enviada por AROMI DI LUSSO al correo electrónico registrado.',
      },
      {
        type: 'paragraph',
        text: 'La entrega del pedido deberá efectuarse dentro del horario de atención habitual. Los horarios de atención podrán variar y serán informados al Cliente durante el proceso de compra o a través de los canales oficiales de AROMI DI LUSSO',
      },
      {
        type: 'paragraph',
        text: 'El pedido permanecerá disponible para ser entregado durante un plazo máximo de siete (7) días calendario, contados desde la fecha de la notificación enviada al Cliente informando que el pedido se encuentra listo para entrega.',
      },
      {
        type: 'paragraph',
        text: 'Para efectuar la entrega del pedido, el Cliente o el tercero autorizado registrado por el Cliente durante el proceso de compra deberá presentar su Documento Nacional de Identidad (DNI) o documento oficial de identidad vigente, así como proporcionar el código único de validación remitido por AROMI DI LUSSO al correo electrónico registrado al momento de la compra.',
      },
      {
        type: 'paragraph',
        text: 'En caso de que la entrega sea realizada a un tercero, este deberá corresponder a la persona cuyos datos hayan sido registrados por el Cliente durante el proceso de compra. El Cliente es responsable de registrar correctamente los datos del tercero autorizado y de contar con la autorización correspondiente para proporcionarlos a AROMI DI LUSSO con la finalidad de gestionar la entrega del pedido.',
      },
      {
        type: 'paragraph',
        text: 'La presentación del documento de identidad y del código único de validación constituye un requisito indispensable para la entrega del pedido. Por razones de seguridad, AROMI DI LUSSO no realizará la entrega del pedido si no puede validar la identidad del Cliente o del tercero autorizado, o si no se proporciona el código único de validación correspondiente.',
      },
      {
        type: 'paragraph',
        text: 'En caso el Cliente no cuente con el código de validación, deberá comunicarse con el Servicio de Atención al Cliente (SAC) para solicitar el reenvío del código al correo electrónico registrado al momento de la compra, previa validación de su identidad.',
      },
      {
        type: 'paragraph',
        text: 'AROMI DI LUSSO verificará la identidad del Cliente o del tercero autorizado antes de efectuar la entrega del pedido, con el fin de garantizar la seguridad del proceso y prevenir entregas a personas no autorizadas.',
      },
      {
        type: 'paragraph',
        text: 'Si el pedido no fuera entregado dentro del plazo antes señalado, este podrá ser devuelto al centro de distribución o almacén de AROMI DI LUSSO. En dicho supuesto, el Cliente deberá comunicarse con el Servicio de Atención al Cliente (SAC) para conocer las alternativas disponibles respecto de su pedido, tales como la reprogramación de la entrega, la evaluación de una modalidad de entrega distinta, la devolución del pedido al almacén o la atención de una solicitud de devolución, según corresponda y de conformidad con las políticas vigentes de AROMI DI LUSSO',
      },
      {
        type: 'paragraph',
        text: 'Al momento de la entrega, el Cliente podrá solicitar la apertura del paquete para verificar que el pedido corresponde a la compra realizada. Cualquier observación relacionada con productos faltantes, productos distintos a los adquiridos o productos con daños visibles podrá ser comunicada inmediatamente al Servicio de Atención al Cliente (SAC) para su atención. De ser necesario, el caso será derivado al Servicio de Atención al Cliente (SAC) a través de los canales oficiales de AROMI DI LUSSO',
      },
      {
        type: 'paragraph',
        text: 'La falta de observación inmediata al momento del retiro no limita el derecho del Cliente de presentar solicitudes de cambio, devolución, garantía o reclamo posterior, conforme a la Política de Cambios y Devoluciones vigente, las condiciones de garantía aplicables y la normativa de protección al consumidor.',
      },
      {
        type: 'paragraph',
        text: 'Las solicitudes de cambios, devoluciones, garantías o reclamos posteriores al retiro del pedido se regirán por la Política de Cambios y Devoluciones vigente de AROMI DI LUSSO, sin perjuicio del derecho del Cliente de presentar reclamos o quejas a través del Libro de Reclamaciones virtual, según corresponda.',
      },
    ],
  },
  {
    id: 'politica-proteccion-datos-personales',
    optionTitle: 'Política de Protección de Datos Personales',
    documentTitle: 'POLÍTICA DE PROTECCIÓN DE DATOS PERSONALES',
    pdfPath: '/assets/aistudio/Pol_tica_de_Protecci_n_de_Datos_Personales_c8d9f482.pdf',
    pdfFileName: 'Politica_de_Proteccion_de_Datos_Personales.pdf',
    blocks: [
      {
        type: 'paragraph',
        text: 'En cumplimiento de lo dispuesto por la Ley N°29733, Ley de Protección de Datos Personales y su reglamento, AROMI DI LUSSO desea poner en conocimiento, los siguientes aspectos relacionados a datos personales:',
      },
      {
        type: 'paragraph',
        text: 'El titular del presente banco de datos en el que se almacenarán los datos personales facilidades en la presente solicitud es AROMI DI LUSSO con RUC 10255778523 con domicilio en Urb. Alborada Sta Rosa I Etapa, mz B lt 37 - SMP.',
      },
      {
        type: 'paragraph',
        text: 'La facilitación voluntaria de sus Datos Personales autoriza su tratamiento únicamente para las finalidades expresamente determinadas en cada uno de los bancos de datos personales en los que sean incorporados.',
      },
      {
        type: 'paragraph',
        text: 'Para cumplir con la finalidad descrita, es obligatorio que nos proporcione ciertos datos personales. La omisión de dichos datos impedirá la prestación del servicio correspondiente, según el caso.',
      },
      {
        type: 'paragraph',
        text: 'Los datos personales no se transferirán a nivel nacional.',
      },
      {
        type: 'paragraph',
        text: 'Los datos personales se transferirán a nivel internacional a: GOOGLE.COM., con sede en Estados Unidos, con la finalidad de brindar servicios de almacenamiento, procesamiento y resguardo de la información en la nube.',
      },
      {
        type: 'paragraph',
        text: 'El plazo de conservación de los datos personales se encuentra detallado en cada una de las políticas de privacidad correspondientes.',
      },
      {
        type: 'paragraph',
        text: 'Puede ejercer los derechos de acceso, rectificación, cancelación y oposición, así como revocar su consentimiento para las finalidades no necesarias para la ejecución de la relación contractual, a través del correo electrónico atención@aromidilusso.com o en nuestras oficinas ubicadas en la dirección señalada líneas arriba.',
      },
      {
        type: 'paragraph',
        text: 'De considerar que no ha sido atendido en el ejercicio de sus derechos puede presentar una reclamación ante la Autoridad Nacional de Protección de Datos Personales, dirigiéndose a la Mesa de Partes del Ministerio de Justicia y Derechos Humanos: Calle Scipión Llona 350, Miraflores, Lima, Perú llenando el formulario publicado en el siguiente enlace https://cdn.www.gob.pe/uploads/document/file/1561027/FOR%20011%20PROCEDIMIENTO%20TRILATERAL%20DE%20TUTELA.pdf.pdf',
      },
    ],
  },
  {
    id: 'politicas-de-publicidad',
    optionTitle: 'Políticas de Publicidad',
    documentTitle: 'POLÍTICAS DE PUBLICIDAD',
    pdfPath: '/assets/aistudio/POL_TICAS_DE_PUBLICIDAD_8dcf74f1.pdf',
    pdfFileName: 'POLITICAS_DE_PUBLICIDAD.pdf',
    blocks: [
      {
        type: 'paragraph',
        text: 'AROMI DI LUSSO informa que para la realización de las finalidades necesarias, se pueden incluir en el tratamiento de los datos decisiones automatizadas, cuyos resultados podrán tener un impacto en las acciones o servicios ofrecidos tales como sugerencias de productos y/o marcas según historial y/o comportamiento de compra, invitaciones especiales a eventos exclusivos, promociones por campañas comerciales, servicios en cabinas de tratamiento, sugerencias de reposición y/o recompra de productos, lanzamientos de marcas y productos, etc. siempre garantizando el cumplimiento de las normativas aplicables y la protección de sus derechos.',
      },
      {
        type: 'paragraph',
        text: 'En cumplimiento de lo dispuesto por la Ley N°29733, Ley de Protección de Datos Personales y su reglamento, AROMI DI LUSSO desea poner en conocimiento, los siguientes aspectos relacionados a datos personales:',
      },
      {
        type: 'paragraph',
        text: 'El titular del presente banco de datos en el que se almacenarán los datos personales facilidades en la presente solicitud es AROMI DI LUSSO con RUC 10255778523 con domicilio en Urb. Alborada Sta Rosa I Etapa, mz B lt 37 - SMP.',
      },
      {
        type: 'paragraph',
        text: 'Con la facilitación voluntaria de sus Datos Personales, se realizará el tratamiento para “Recopilar los datos personales para enviar publicidad y realizar la prospección comercial”.',
      },
      {
        type: 'paragraph',
        text: 'Para llevar a cabo la finalidad descrita, es obligatorio nos proporcione los siguientes datos personales: nombre y apellidos, número del documento nacional de identidad, dirección de correo electrónico, número de teléfono celular. No utilizaremos datos sensibles. De no proporcionar los datos obligatorios no se le podrá brindar el servicio.',
      },
      {
        type: 'paragraph',
        text: 'Los datos personales se transferirán a nivel nacional a: No se transfiere',
      },
      {
        type: 'paragraph',
        text: 'Los datos personales se transferirán a nivel internacional a: Los datos personales se transferirán a nivel internacional a: GOOGLE.COM., con sede en Estados Unidos.',
      },
      {
        type: 'paragraph',
        text: 'Los datos serán conservados durante el plazo de tres años, siempre que contemos con el consentimiento.',
      },
      {
        type: 'paragraph',
        text: 'Puede ejercer los derechos de acceso, rectificación, cancelación y oposición, así como revocar su consentimiento para las finalidades no necesarias para la ejecución de la relación contractual, a través del correo electrónico atencion@aromidilusso.com o en nuestras oficinas ubicadas en la dirección señalada líneas arriba.',
      },
      {
        type: 'paragraph',
        text: 'De considerar que no ha sido atendido en el ejercicio de sus derechos puede presentar una reclamación ante la Autoridad Nacional de Protección de Datos Personales, dirigiéndose a la Mesa de Partes del Ministerio de Justicia y Derechos Humanos: Calle Scipion Llona 350, Miraflores, Lima, Perú llenando el formulario publicado en el siguiente enlace https://cdn.www.gob.pe/uploads/document/file/1561027/FOR%20011%20PROCEDIMIENTO%20TRILATERAL%20DE%20TUTELA.pdf.pdf',
      },
      {
        type: 'paragraph',
        text: 'El contacto del Oficial de Datos Personales designado por AROMI DI LUSSO es el siguiente: ewjs2003@aromidilusso.com',
      },
    ],
  },
  {
    id: 'politicas-cambios-y-devoluciones',
    optionTitle: 'Políticas de Cambios y Devoluciones',
    documentTitle: 'POLÍTICAS DE CAMBIOS Y DEVOLUCIONES',
    pdfPath: '/assets/aistudio/POL_TICAS_DE_CAMBIOS_Y_DEVOLUCIONES_99589a1e.pdf',
    pdfFileName: 'POLITICAS_DE_CAMBIOS_Y_DEVOLUCIONES.pdf',
    blocks: [
      {
        type: 'paragraph',
        text: 'AROMI DI LUSSO, garantiza la posibilidad de efectuar cambios y devoluciones de su compra durante los primeros 7 días hábiles después de la entrega del producto.',
      },
      {
        type: 'paragraph',
        text: 'Para ello, deberán ser requeridos por medio del correo electrónico clientes@apromidilusso.com o escribir al número de WhatsApp +51 997 248 953 que se especifica en la página web.',
      },
      {
        type: 'paragraph',
        text: 'Para que el Usuario pueda solicitar a AROMI DI LUSSO el cambio o devolución deberá cumplir con las siguientes condiciones:',
      },
      {
        type: 'bullets',
        items: [
          'El producto no debe estar averiado o deteriorado por acciones correspondientes a los clientes.',
          'El producto debe conservar sus etiquetas, empaques originales y elementos de seguridad (cajas, envolturas, films, sellos, plásticos o precintos), cuando estos existan.',
          'El producto no debe presentar señales de uso, aplicación, manipulación, suciedad, desgaste, alteración del contenido o del envase.',
          'El plazo para efectuar los cambios o devoluciones no deberá exceder de los SIETE (7) días hábiles desde la fecha de entrega.',
          'AROMI DI LUSSO se reserva el derecho de aceptar la devolución de aquel producto que no cumpla con los requerimientos y condiciones antes señalados, sin que AROMI DI LUSSO asuma alguna responsabilidad frente al Usuario, por causa de no haber aceptado la devolución.',
        ],
      },
      {
        type: 'paragraph',
        text: 'El procedimiento para la devolución del dinero pagado seguirá el siguiente orden:',
      },
      {
        type: 'paragraph',
        text: 'En caso el producto se haya cancelado con tarjeta de crédito, se reembolsará el dinero en la tarjeta utilizada en un plazo determinado por las entidades bancarias, después que AROMI DI LUSSO acepte la devolución. Queda claramente entendido que, los plazos antes indicados dependen directamente de la entidad bancaria del consumidor. La devolución bancaria solo aplica para reembolsos sobre la totalidad de la orden. Para conocer en detalle nuestra política de reembolsos escribanos a clientes@apromidilusso.com.',
      },
      {
        type: 'paragraph',
        text: 'En caso el producto se haya cancelado mediante depósito bancario, AROMI DI LUSSO, luego de haber aceptado la devolución del dinero, requerirá al usuario la indicación de un número de cuenta bancaria, que se encuentre a su nombre para realizar la devolución del dinero.',
      },
      {
        type: 'paragraph',
        text: '“En el supuesto en que por un error o evento fuera de control de AROMI DI LUSSO se consigne un precio erróneo y el precio correcto del producto sea más alto que el consignado en su orden de compra, nos contactaremos con usted dentro de las 72 horas a la transacción para informarle este hecho y realizar las coordinaciones necesarias”',
      },
      {
        type: 'heading',
        text: 'DECLARACIÓN DE GARANTIAS DE LOS PRODUCTOS',
      },
      {
        type: 'bullets',
        items: [
          'El producto deberá tener la garantía vigente.',
          'El Usuario deberá mostrar la boleta o factura de adquisición y el documento de garantía, si correspondiera.',
          'La garantía del producto aplicará sólo cuando sea por un defecto de fabricación, falla técnica o irregularidad, por lo que, ésta no aplicará cuando el producto presenta señales de mal uso por parte del Usuario Autorizado.',
        ],
      },
      {
        type: 'heading',
        text: 'DECLARACIÓN SOBRE COMPROBANTES DE PAGO',
      },
      {
        type: 'paragraph',
        text: 'Según el reglamento de Comprobantes de Pago aprobado por la Resolución de Superintendencia N° 007-99 / SUNAT (RCP) y el Texto Único Ordenado de la Ley del Impuesto General a las Ventas e Impuesto Selectivo al Consumo, aprobado mediante Decreto Supremo N° 055-99-EF y normas modificatorias (TUO del IGV) , se concluye: “No existe ningún procedimiento vigente que permita el canje de boletas de venta por facturas, más aún las notas de crédito no se encuentran previstas para modificar al adquirente o usuario que figura en el comprobante de pago original”. Por lo cual el cliente deberá decidir correctamente el documento que solicitará como comprobante al momento de su compra, ya que según los párrafos citados no procederá cambio alguno.',
      },
      {
        type: 'paragraph',
        text: 'Las facturas electrónicas y las boletas de venta electrónicas gestionadas en el proceso de compra vinculadas a estos comprobantes electrónicos serán puestas a disposición a través de un envío al correo electrónico designado por el cliente, los datos necesarios para que éste pueda consultar el comprobante electrónico en la señalada web y tenga la posibilidad de descargarlo, de acuerdo al Artículo 15 de la Resolución de Superintendencia N° 097-2012/SUNAT, Resolución de Superintendencia que crea el Sistema de Emisión Electrónica desarrollado desde los sistemas del contribuyente.',
      },
      {
        type: 'heading',
        text: 'DISPOSICIONES FINALES',
      },
      {
        type: 'bullets',
        items: [
          'El Usuario indemnizará y mantendrá indemne a AROMI DI LUSSO, sus filiales, empresas controladas y/o controlantes, directivos, administradores, representantes y empleados, por todos los daños y perjuicios que pudieran sufrir por causa del incumplimiento por parte del Usuario de los Términos y Condiciones Generales y demás Políticas que se entienden incorporadas al presente o por la violación de cualesquiera leyes o derechos de terceros, incluyendo honorarios y gastos de abogados que sean incluidos por AROMI DI LUSSO y/o por las empresas y personas referidas anteriormente.',
          'Las disposiciones señaladas en el presente documento se encuentran conforme a las leyes del Perú, sin dar efecto a cualquier principio de conflictos de ley. Si alguna disposición de estos Términos y Condiciones es declarada ilegal, o presenta un vacío, o por cualquier razón resulta inaplicable, la misma deberá ser interpretada dentro del marco del mismo y en cualquier caso no afectará la validez y la aplicabilidad de las provisiones restantes. Este acuerdo estará regido en todos sus puntos por las leyes vigentes en la República del Perú, por tanto, cualquier controversia derivada del presente acuerdo, su existencia, validez, interpretación, alcance o cumplimiento, será sometida a los tribunales competentes de la ciudad de Lima, Perú.',
          'Cualquier comentario, inquietud o reclamación respecto de los anteriores Términos y Condiciones, la Política de Privacidad, o la ejecución de cualquiera de éstos, deberá ser notificada por escrito a AROMI DI LUSSO a la siguiente dirección: en Urb. Alborada Sta Rosa I Etapa, mz B lt 37 - SMP.',
        ],
      },
      {
        type: 'heading',
        text: 'DISPOSICIONES ADICIONALES',
      },
      {
        type: 'paragraph',
        text: 'Sin perjuicio de lo establecido en la Política General de Cambios y Devoluciones, AROMI DI LUSSO informa que los productos cuentan con condiciones especiales debido a la naturaleza de los mismos como por ejemplo mantenerlos bajo el sol, en temperaturas altas que afectan su color y olor.',
      },
      {
        type: 'paragraph',
        text: 'Tratándose de productos que no cuenten con precinto de seguridad, la solicitud de cambio o devolución será evaluada de manera individual, considerando el estado del producto y demás elementos objetivos que permitan determinar si ha sido utilizado.',
      },
      {
        type: 'paragraph',
        text: 'Esta restricción responde a razones de higiene, seguridad y protección de la salud del consumidor, y es consistente con las buenas prácticas del sector beauty y cuidado personal.',
      },
      {
        type: 'subheading',
        text: 'Excepciones:',
      },
      {
        type: 'paragraph',
        text: 'De manera excepcional, AROMI DI LUSSO evaluará solicitudes de cambio o devolución en los siguientes casos:',
      },
      {
        type: 'bullets',
        items: [
          'El producto presente un defecto de fabricación debidamente comprobado.',
          'El producto haya sido entregado con daño visible de origen o con un error imputable a AROMI DI LUSSO (producto incorrecto, vencido o en mal estado al momento de la entrega).',
        ],
      },
      {
        type: 'paragraph',
        text: 'En estos supuestos, el usuario deberá comunicar el hecho dentro del plazo máximo de siete (7) días hábiles desde la entrega del producto, adjuntando evidencia que permita la evaluación del caso.',
      },
    ],
  },
];
