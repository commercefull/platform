import { jsonResponse } from 'libs/apiResponse';
import type { HttpRequest, HttpResponse } from 'libs/http';
import { manageAttributeOptionsUseCase } from '../../application/useCases/wired';
import type { ProductAttributeOptionRecord as ProductAttributeOption } from '../../domain/entities/ProductModel';

/** Expose `sortOrder` as an alias for `position` in API responses */
function mapOption(option: ProductAttributeOption): Record<string, unknown> {
  return { ...option, sortOrder: option.position };
}

class AttributeOptionController {
  /**
   * GET /attribute-options/:id
   * Get a single attribute option by ID
   */
  getAttributeOption = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
    const { id } = req.params;

    // Guard against literal "null" or "undefined" strings
    if (!id || id === 'null' || id === 'undefined') {
      jsonResponse(res, 400, { success: false, error: 'Invalid attribute option ID' });
      return;
    }

    const option = await manageAttributeOptionsUseCase.findOne(id);

    if (!option) {
      jsonResponse(res, 404, { success: false, error: 'Attribute option not found' });
      return;
    }

    jsonResponse(res, 200, { success: true, data: mapOption(option) });
  };

  /**
   * GET /attribute-options/attribute/:attributeId
   * Get all options for an attribute
   */
  getOptionsByAttribute = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
    const { attributeId } = req.params;
    const options = await manageAttributeOptionsUseCase.findByAttribute(attributeId);

    jsonResponse(res, 200, { success: true, data: options.map(mapOption) });
  };

  /**
   * GET /attribute-options/attribute/:attributeId/value/:value
   * Find an option by value
   */
  getOptionByValue = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
    const { attributeId, value } = req.params;
    const option = await manageAttributeOptionsUseCase.findByValue(attributeId, value);

    if (!option) {
      jsonResponse(res, 404, { success: false, error: 'Attribute option not found' });
      return;
    }

    jsonResponse(res, 200, { success: true, data: mapOption(option) });
  };

  /**
   * POST /attribute-options
   * Create a new attribute option
   */
  createAttributeOption = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
    const { attributeId, value, label, sortOrder } = req.body as {
      attributeId?: string;
      value?: string;
      label?: string;
      sortOrder?: number;
    };

    if (!attributeId || !value) {
      jsonResponse(res, 400, { success: false, error: 'attributeId and value are required' });
      return;
    }

    const option = await manageAttributeOptionsUseCase.create({
      attributeId,
      value,
      label: label || value,
      position: sortOrder ?? 0,
    });

    jsonResponse(res, 201, { success: true, data: mapOption(option) });
  };

  /**
   * PUT /attribute-options/:id
   * Update an attribute option
   */
  updateAttributeOption = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
    const { id } = req.params;
    const { value, label, sortOrder } = req.body as { value?: string; label?: string; sortOrder?: number };

    const existing = await manageAttributeOptionsUseCase.findOne(id);
    if (!existing) {
      jsonResponse(res, 404, { success: false, error: 'Attribute option not found' });
      return;
    }

    const updated = await manageAttributeOptionsUseCase.update(id, {
      value,
      label,
      position: sortOrder,
    });

    jsonResponse(res, 200, { success: true, data: mapOption(updated as ProductAttributeOption) });
  };

  /**
   * DELETE /attribute-options/:id
   * Delete an attribute option
   */
  deleteAttributeOption = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
    const { id } = req.params;

    const existing = await manageAttributeOptionsUseCase.findOne(id);
    if (!existing) {
      jsonResponse(res, 404, { success: false, error: 'Attribute option not found' });
      return;
    }

    await manageAttributeOptionsUseCase.delete(id);

    jsonResponse(res, 200, { success: true, message: 'Attribute option deleted successfully' });
  };
}

export default new AttributeOptionController();
